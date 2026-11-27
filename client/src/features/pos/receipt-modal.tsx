import { X, Printer, Mail, Plus, Check, Download } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import type { Transaction, CartItem } from "@shared/schema";
import { jsPDF } from 'jspdf';
import { useToast } from "@/hooks/use-toast";
import { apiCall, API_ENDPOINTS, rawApiFetch } from "@/lib/api-config";
import { useEffect } from "react";
import { usbPrinter } from "@/lib/usb-printer";
import { tryAgentPrintReceipt, tryAgentPrintKitchen } from "@/lib/print-agent";
import { useQuery } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import type { RootState } from "@/store/store";
import { useAttendantAuth } from "@/contexts/AttendantAuthContext";
import { offlineStorage } from "@/lib/offline-storage";

interface ReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: Transaction | null;
  onNewTransaction: () => void;
}

export default function ReceiptModal({
  isOpen,
  onClose,
  transaction,
  onNewTransaction,
}: ReceiptModalProps) {
  const { toast } = useToast();

  const adminData = localStorage.getItem('adminData');
  const admin = adminData ? JSON.parse(adminData) : null;
  const token = localStorage.getItem('token');

  // Resolve the ACTIVE shop the same way the rest of POS does (see pos.tsx /
  // checkout-modal): selected shop (Redux) → attendant's shop → admin fields.
  // admin.primaryShop may be a different branch, so per-shop receipt settings
  // (paybill, contact, receipt email) must come from the resolved shop.
  const { attendant, token: attendantToken } = useAttendantAuth();
  const selectedShopId = useSelector((state: RootState) => state.shop.selectedShopId);
  const attendantShopId =
    typeof attendant?.shopId === 'object' ? (attendant?.shopId as any)?._id : attendant?.shopId;
  const primaryShopId =
    typeof admin?.primaryShop === 'object' ? admin?.primaryShop?._id : admin?.primaryShop;
  const shopId =
    selectedShopId || attendantShopId || admin?.shopId || admin?.shop || primaryShopId;

  const { data: activeShop } = useQuery<any>({
    queryKey: ['shop', shopId],
    queryFn: async () => {
      try {
        const res = await apiCall(API_ENDPOINTS.shop.getShopById(shopId as string));
        const data = await res.json();
        offlineStorage.saveSetting(`shop:${shopId}`, data).catch(() => {});
        return data;
      } catch (err) {
        const cached = await offlineStorage.getSetting(`shop:${shopId}`).catch(() => null);
        if (cached) return cached;
        throw err;
      }
    },
    enabled: !!shopId && !!(token || attendantToken),
  });

  const primaryShop = activeShop || (typeof admin?.primaryShop === 'object' ? admin?.primaryShop : null);
  const attendantName = admin?.attendantId?.username || admin?.username || 'Staff';
  const items = (transaction?.items as CartItem[]) || [];
  const transactionDate = new Date();
  const shopTaxRate = primaryShop?.tax || 0;
  const currency = primaryShop?.currency || 'KES';
  const transactionTax = Number((transaction as any)?.tax ?? (transaction as any)?.totaltax ?? 0);
  const paybillAccount = primaryShop?.paybill_account || primaryShop?.paybillAccount || '';
  const paybillTill = primaryShop?.paybill_till || primaryShop?.paybillTill || '';
  const paybillName = primaryShop?.paybill_name || primaryShop?.paybillName || '';

  const extraChargesArr: { name: string; amount: number }[] = Array.isArray((transaction as any)?.extraCharges)
    ? (transaction as any).extraCharges
    : [];
  const extraChargesTotal: number = (transaction as any)?.extraChargesTotal
    || extraChargesArr.reduce((s, c) => s + (c.amount || 0), 0);
  const extraChargeLabel = extraChargesArr[0]?.name || (transaction as any)?.salesnote || "Extra Charge";
  const extraCharge = extraChargesTotal > 0
    ? { label: extraChargeLabel, amount: extraChargesTotal }
    : null;

  const getPrintData = () => ({
    shopName: primaryShop?.name || 'Business Name',
    shopAddress: primaryShop?.address || '',
    shopContact: primaryShop?.contact || '',
    shopEmail: (primaryShop as any)?.email_receipt || primaryShop?.receiptemail || '',
    paybill_account: paybillAccount,
    paybill_till: paybillTill,
    paybill_name: paybillName,
    showPaymentMethod: primaryShop?.receipt_show_payment !== false,
    footerText: primaryShop?.receipt_footer || '',
    receiptNumber: transaction?.id?.toString() ?? '',
    date: transactionDate.toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit',
    }),
    currency: primaryShop?.currency ?? 'KES',
    items: items.map(item => ({
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.price,
      total: item.total,
      serialnumber: (item as any)?.serialnumber || '',
    })),
    subtotal: transaction?.subtotal ?? 0,
    tax: transactionTax,
    total: transaction?.total ?? 0,
    paymentMethod: transaction?.paymentMethod ?? 'cash',
    customerName: transaction?.customerName || 'Walk-in',
    attendant: attendantName,
    splitPayment: transaction?.paymentMethod === 'split' ? {
      cash: transaction.amountPaid || 0,
      mpesa: (transaction as any).mpesaTotal || 0,
      bank: (transaction as any).bankTotal || 0,
    } : undefined,
    extraCharge: extraCharge || undefined,
    mpesaRef: transaction?.paymentMethod === 'mpesa' ? ((transaction as any)?.mpesaTransId || '') : '',
  });

  const browserPrint = () => {
    const cur = currency;
    const html = `<!DOCTYPE html><html><head><title>Receipt</title>
<style>
  body{font-family:monospace;font-size:12px;width:280px;margin:0 auto;padding:8px}
  .center{text-align:center} .bold{font-weight:bold}
  .row{display:flex;justify-content:space-between}
  hr{border:none;border-top:1px dashed #000;margin:6px 0}
  @media print{@page{size:80mm auto;margin:0}body{width:72mm}}
</style></head><body>
<div class="center bold">${primaryShop?.name || 'Business Name'}</div>
${primaryShop?.address ? `<div class="center">${primaryShop.address}</div>` : ''}
${primaryShop?.contact ? `<div class="center">Tel: ${primaryShop.contact}</div>` : ''}
${paybillAccount ? `<div class="center">Paybill: ${paybillAccount}${paybillTill ? ` / Acc: ${paybillTill}` : ''}</div>` : ''}
${!paybillAccount && paybillTill ? `<div class="center">Buy Goods Till: ${paybillTill}</div>` : ''}
${(paybillAccount || paybillTill) && paybillName ? `<div class="center">(${paybillName})</div>` : ''}
<div class="center bold">SALES RECEIPT</div>
<hr/>
<div class="row"><span>Receipt #</span><span>${transaction?.id}</span></div>
<div class="row"><span>Date</span><span>${transactionDate.toLocaleDateString()}</span></div>
<div class="row"><span>Customer</span><span>${transaction?.customerName || 'Walk-in'}</span></div>
<div class="row"><span>By</span><span>${attendantName}</span></div>
<hr/>
${items.map(item => `
<div>${item.name}</div>
<div class="row"><span>  ${item.quantity} x ${cur} ${Number(item.price).toFixed(2)}</span><span>${cur} ${Number(item.total).toFixed(2)}</span></div>
${Number(item.discount) > 0 ? `<div class="row"><span>  Discount</span><span>-${cur} ${(Number(item.discount)*item.quantity).toFixed(2)}</span></div>` : ''}
`).join('')}
<hr/>
<div class="row"><span>Subtotal</span><span>${cur} ${Number(transaction?.subtotal).toFixed(2)}</span></div>
<div class="row"><span>Tax</span><span>${cur} ${transactionTax.toFixed(2)}</span></div>
${extraCharge ? `<div class="row"><span>${extraCharge.label}</span><span>${cur} ${extraCharge.amount.toFixed(2)}</span></div>` : ''}
<div class="row bold"><span>TOTAL</span><span>${cur} ${Number(transaction?.total).toFixed(2)}</span></div>
${primaryShop?.receipt_show_payment !== false ? `<div class="row"><span>Payment</span><span>${transaction?.paymentMethod}</span></div>` : ''}
${primaryShop?.receipt_show_payment !== false && transaction?.paymentMethod === 'mpesa' && (transaction as any)?.mpesaTransId ? `<div class="row"><span>M-Pesa Ref</span><span>${(transaction as any).mpesaTransId}</span></div>` : ''}
<hr/>
<div class="center">${primaryShop?.receipt_footer || 'Thank you for your business!'}</div>
</body></html>`;
    const w = window.open('', '_blank', 'width=400,height=600');
    if (!w) return;
    w.document.write(html);
    w.document.close();
    setTimeout(() => { w.focus(); w.print(); }, 400);
  };

  // Restaurant mode: the kitchen gets its own ticket (items/quantities only,
  // no prices) in addition to the customer receipt.
  const printKitchenTicket = async () => {
    const ticket = {
      shopName: primaryShop?.name || 'Kitchen',
      orderNumber: String(transaction?.id ?? Date.now()),
      date: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      customerName: transaction?.customerName && transaction.customerName !== 'Walk-in' ? transaction.customerName : undefined,
      attendant: attendantName,
      note: extraChargesArr[0]?.name,
      items: items.map((item: any) => ({ name: item.name, quantity: item.quantity, note: item.accompaniments || '' })),
    };
    try {
      const statusRes = await rawApiFetch('/api/printer/status', { auth: 'none' });
      const status = statusRes.ok ? await statusRes.json() : null;
      if (!status?.initialized) return;

      if (status?.config?.type === 'TCP') {
        try {
          if (await tryAgentPrintKitchen(status.config, ticket)) {
            toast({ title: "Order Sent to Kitchen", description: `Order #${ticket.orderNumber} printed.` });
            return;
          }
        } catch (agentErr: any) {
          toast({ title: "Kitchen Print Failed", description: agentErr?.message || "Could not reach the kitchen printer.", variant: "destructive" });
        }
      }

      if (status?.config?.type === 'WEBUSB') {
        if (!usbPrinter.isConnected()) await usbPrinter.reconnect();
        if (!usbPrinter.isConnected()) return;
        try {
          await usbPrinter.printKitchenTicket(ticket);
          toast({ title: "Order Sent to Kitchen", description: `Order #${ticket.orderNumber} printed.` });
        } catch (usbErr: any) {
          toast({ title: "Kitchen Print Failed", description: usbErr.message, variant: "destructive" });
        }
        return;
      }

      const html = `<!DOCTYPE html><html><head><title>Kitchen Order</title>
<style>
  body{font-family:monospace;font-size:14px;width:280px;margin:0 auto;padding:8px}
  .center{text-align:center} .bold{font-weight:bold}
  hr{border:none;border-top:1px dashed #000}
  .item{font-size:18px;font-weight:bold;margin:6px 0}
</style></head><body>
<div class="center bold" style="font-size:18px">KITCHEN ORDER</div>
<div class="center">${ticket.shopName}</div>
<hr/>
<div class="bold" style="font-size:18px">Order #: ${ticket.orderNumber}</div>
<div>Time: ${ticket.date}</div>
${ticket.customerName ? `<div>Customer: ${ticket.customerName}</div>` : ''}
<div>Waiter: ${ticket.attendant}</div>
<hr/>
${ticket.items.map((i: any) => `<div class="item">${i.quantity}x ${i.name}${i.note ? `<div style="font-size:13px;font-weight:normal;padding-left:10px;color:#555;margin-top:2px">${i.note}</div>` : ''}</div>`).join('')}
${ticket.note ? `<hr/><div>Note: ${ticket.note}</div>` : ''}
</body></html>`;
      const w = window.open('', '_blank', 'width=400,height=600');
      if (!w) return;
      w.document.write(html);
      w.document.close();
      setTimeout(() => { w.focus(); w.print(); }, 400);
    } catch (err) {
      console.error('Kitchen ticket print failed:', err);
    }
  };

  const printThermal = async (receiptData?: any) => {
    await printCustomerReceipt(receiptData);
    if ((primaryShop as any)?.isRestaurant) await printKitchenTicket();
  };

  const printCustomerReceipt = async (receiptData?: any) => {
    const data = (receiptData && typeof receiptData.preventDefault !== 'function')
      ? receiptData
      : getPrintData();

    try {
      const statusRes = await rawApiFetch('/api/printer/status', { auth: 'none' });
      const status = statusRes.ok ? await statusRes.json() : null;
      if (!status?.initialized) return;

      if (status?.config?.type === 'WEBUSB') {
        if (!usbPrinter.isConnected()) await usbPrinter.reconnect();
        if (!usbPrinter.isConnected()) return;
        try {
          await usbPrinter.printReceipt({
            shopName: data.shopName, shopAddress: data.shopAddress,
            shopContact: data.shopContact, shopEmail: data.shopEmail,
            paybill_account: data.paybill_account, paybill_till: data.paybill_till,
            paybill_name: data.paybill_name,
            receiptNumber: data.receiptNumber, date: data.date, currency: data.currency,
            items: data.items.map((i: any) => ({
              name: i.name, quantity: i.quantity,
              unitPrice: i.unitPrice, total: i.total, discount: i.discount,
            })),
            subtotal: data.subtotal, tax: data.tax, total: data.total,
            paymentMethod: data.paymentMethod, customerName: data.customerName,
            attendant: data.attendant, splitPayment: data.splitPayment,
            extraCharge: data.extraCharge, mpesaRef: data.mpesaRef,
            showPaymentMethod: data.showPaymentMethod, footerText: data.footerText,
          });
          toast({ title: "Receipt Printed", description: "Sent to USB printer" });
        } catch (usbErr: any) {
          toast({ title: "USB Print Failed", description: usbErr.message, variant: "destructive" });
        }
        return;
      }

      if (status?.config?.type === 'BROWSER') { browserPrint(); return; }

      // Network (TCP) printers: print through the local print agent, since
      // the cloud server can't reach a printer on the shop's own network.
      if (status?.config?.type === 'TCP') {
        try {
          const handled = await tryAgentPrintReceipt(status.config, data);
          if (handled) {
            toast({ title: "Receipt Printed", description: "Sent to network printer" });
            return;
          }
          toast({
            title: "Print Agent Not Running",
            description: "Start the Pointify Print Agent on this computer to print to the network printer. Opening the browser print dialog instead.",
            variant: "destructive",
          });
        } catch (agentErr: any) {
          toast({
            title: "Print Failed",
            description: (agentErr?.message || "Could not print via the print agent") + " — opening the browser print dialog instead.",
            variant: "destructive",
          });
        }
        // Fall back to the browser print dialog so the cashier can still
        // hand over a receipt (same behavior as receipt-view).
        browserPrint();
        return;
      }

      const response = await apiCall('/api/printer/salereceipt', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      const respo = await response.json();
      if (respo.success) {
        toast({ title: "Receipt Printed", description: "Sent to printer successfully" });
      } else {
        browserPrint();
      }
    } catch { browserPrint(); }
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text(primaryShop?.name || 'Store Name', 105, 20, { align: 'center' });
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    if (primaryShop?.address) doc.text(primaryShop.address, 105, 30, { align: 'center' });
    if (primaryShop?.contact) doc.text(`Phone: ${primaryShop.contact}`, 105, 35, { align: 'center' });
    const shopEmail = (primaryShop as any)?.email_receipt || primaryShop?.receiptemail || (primaryShop as any)?.email;
    if (shopEmail) doc.text(`Email: ${shopEmail}`, 105, 40, { align: 'center' });
    if (paybillAccount) {
      doc.text(`Paybill: ${paybillAccount}${paybillTill ? ` / Acc: ${paybillTill}` : ''}`, 105, 45, { align: 'center' });
    } else if (paybillTill) {
      doc.text(`Buy Goods Till: ${paybillTill}`, 105, 45, { align: 'center' });
    }
    if ((paybillAccount || paybillTill) && paybillName) {
      doc.text(`(${paybillName})`, 105, 50, { align: 'center' });
    }
    doc.setFontSize(16);
    doc.setFont('helvetica', 'bold');
    doc.text('SALES RECEIPT', 105, 55, { align: 'center' });
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Receipt #: ${transaction?.id}`, 20, 70);
    doc.text(`Date: ${transactionDate.toLocaleDateString()}`, 20, 75);
    doc.text(`Time: ${transactionDate.toLocaleTimeString()}`, 20, 80);
    doc.text(`Attendant: ${attendantName}`, 20, 85);
    doc.text(`Customer: ${transaction?.customerName || 'Walk-in'}`, 20, 90);
    let yPos = 105;
    doc.setFont('helvetica', 'bold');
    doc.text('Item', 20, yPos); doc.text('Qty', 100, yPos);
    doc.text('Price', 130, yPos); doc.text('Total', 160, yPos);
    doc.setLineWidth(0.5);
    doc.line(20, yPos + 2, 190, yPos + 2);
    yPos += 10;
    doc.setFont('helvetica', 'normal');
    items.forEach(item => {
      doc.text(item.name.substring(0, 20), 20, yPos);
      doc.text(item.quantity.toString(), 100, yPos);
      doc.text(`${currency} ${item.price.toFixed(2)}`, 130, yPos);
      doc.text(`${currency} ${item.total.toFixed(2)}`, 160, yPos);
      yPos += 8;
    });
    yPos += 10;
    doc.line(20, yPos, 190, yPos);
    yPos += 10;
    doc.text(`Subtotal: ${currency} ${(transaction?.subtotal ?? 0).toFixed(2)}`, 130, yPos); yPos += 8;
    doc.text(`Tax (${shopTaxRate}%): ${currency} ${transactionTax.toFixed(2)}`, 130, yPos); yPos += 8;
    if (extraCharge) {
      doc.text(`${extraCharge.label}: ${currency} ${extraCharge.amount.toFixed(2)}`, 130, yPos);
      yPos += 8;
    }
    doc.setFont('helvetica', 'bold');
    doc.text(`Total: ${currency} ${(transaction?.total ?? 0).toFixed(2)}`, 130, yPos);
    if (transaction?.paymentMethod === 'split') {
      yPos += 15;
      doc.setFont('helvetica', 'bold');
      doc.text('Payment Breakdown:', 20, yPos); yPos += 8;
      doc.setFont('helvetica', 'normal');
      if (transaction.amountPaid > 0) { doc.text(`Cash: ${currency} ${transaction.amountPaid.toFixed(2)}`, 20, yPos); yPos += 6; }
      if ((transaction as any).mpesaNewTotal > 0) { doc.text(`M-Pesa: ${currency} ${(transaction as any).mpesaNewTotal.toFixed(2)}`, 20, yPos); yPos += 6; }
      if ((transaction as any).bankTotal > 0) { doc.text(`Bank: ${currency} ${(transaction as any).bankTotal.toFixed(2)}`, 20, yPos); yPos += 6; }
    } else {
      yPos += 15;
      doc.setFont('helvetica', 'normal');
      doc.text(`Payment Method: ${transaction?.paymentMethod}`, 20, yPos);
      if (transaction?.paymentMethod === 'credit' && Number((transaction as any).amountPaid) > 0) {
        yPos += 6; doc.text(`Paid: ${currency} ${Number((transaction as any).amountPaid).toFixed(2)}`, 20, yPos);
        yPos += 6; doc.text(`Balance: ${currency} ${Number((transaction as any).outstandingBalance || 0).toFixed(2)}`, 20, yPos);
      }
      if (transaction?.paymentMethod === 'mpesa' && (transaction as any)?.mpesaTransId) {
        yPos += 6;
        doc.text(`M-Pesa Ref: ${(transaction as any).mpesaTransId}`, 20, yPos);
      }
    }
    yPos += 20;
    doc.setFontSize(10);
    doc.text('Thank you for your business!', 105, yPos, { align: 'center' });
    doc.save(`receipt-${transaction?.id}-${new Date().toISOString().split('T')[0]}.pdf`);
  };

  useEffect(() => {
    if (isOpen && transaction && admin?.autoPrint === true) {
      printThermal();
    }
  }, [isOpen, transaction]);

  if (!transaction) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100%-1.5rem)] max-w-sm sm:max-w-md rounded-2xl sm:rounded-xl bg-white border-0 shadow-2xl flex flex-col overflow-hidden p-0 max-h-[92dvh] gap-0 [&>button:last-child]:hidden">
        <DialogTitle className="sr-only">Transaction Complete</DialogTitle>

        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-green-500 rounded-full flex items-center justify-center shrink-0">
              <Check className="h-3.5 w-3.5 text-white" />
            </div>
            <h2 className="text-base font-bold text-gray-900">Transaction Complete</h2>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
          >
            <X className="h-3.5 w-3.5 text-gray-500" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 text-sm">

          {/* Success strip */}
          <div className="flex items-center gap-2 bg-green-50 border border-green-100 rounded-xl px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-green-700">Payment Successful</p>
              <p className="text-[11px] text-gray-500">
                {transactionDate.toLocaleDateString()} · {transactionDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            <span className="text-[11px] font-mono text-gray-400 shrink-0">#{transaction.id || 'N/A'}</span>
          </div>

          {/* Receipt card */}
          <div className="border border-gray-200 rounded-xl overflow-hidden">

            {/* Store header */}
            <div className="bg-gray-50 px-3 py-2.5 text-center border-b border-gray-200">
              <p className="font-bold text-gray-900 text-sm">{primaryShop?.name || 'Store Name'}</p>
              {primaryShop?.address && (
                <p className="text-[11px] text-gray-500 mt-0.5 truncate">{primaryShop.address}</p>
              )}
              <div className="flex flex-wrap justify-center gap-x-2 mt-0.5">
                {primaryShop?.contact && (
                  <span className="text-[11px] text-gray-500">📞 {primaryShop.contact}</span>
                )}
                {((primaryShop as any)?.email_receipt || primaryShop?.receiptemail) && (
                  <span className="text-[11px] text-gray-500 truncate max-w-[160px]">
                    ✉ {(primaryShop as any)?.email_receipt || primaryShop?.receiptemail}
                  </span>
                )}
              </div>
              {(paybillAccount || paybillTill) && (
                <p className="text-[11px] text-gray-400 mt-0.5">
                  {paybillAccount ? `Paybill: ${paybillAccount}` : `Buy Goods: ${paybillTill}`}
                  {paybillAccount && paybillTill && ` · Acc: ${paybillTill}`}
                </p>
              )}
              {(paybillAccount || paybillTill) && paybillName && (
                <p className="text-[10px] text-gray-400" data-testid="text-paybill-name">({paybillName})</p>
              )}
            </div>

            {/* Transaction meta */}
            <div className="px-3 py-2 border-b border-dashed border-gray-200 grid grid-cols-2 gap-y-1 text-xs">
              <span className="text-gray-500">Transaction</span>
              <span className="text-right font-medium">#{transaction.id || 'N/A'}</span>
              <span className="text-gray-500">Served by</span>
              <span className="text-right font-medium truncate">{attendantName}</span>
            </div>

            {/* Items */}
            <div className="px-3 py-2 border-b border-dashed border-gray-200 space-y-1.5 text-xs">
              {items.map((item, index) => (
                <div key={`${item.id}-${index}`}>
                  <div className="flex justify-between gap-2">
                    <span className="font-medium text-gray-800 flex-1 min-w-0">
                      <span className="block truncate">{item.name}</span>
                      <span className="text-gray-400 font-normal">
                        x{item.quantity} @ {currency} {Number(item.price).toFixed(2)}
                      </span>
                    </span>
                    <span className="font-semibold shrink-0">{currency} {Number(item.total).toFixed(2)}</span>
                  </div>
                  {Number(item.discount) > 0 && (
                    <div className="flex justify-between text-green-600 pl-2">
                      <span>Discount</span>
                      <span>-{currency} {(Number(item.discount) * Number(item.quantity)).toFixed(2)}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Totals */}
            <div className="px-3 py-2 space-y-1 text-xs">
              <div className="flex justify-between text-gray-600">
                <span>Subtotal</span>
                <span className="font-medium">{currency} {Number(transaction.subtotal).toFixed(2)}</span>
              </div>
              {items.some(item => Number(item.discount) > 0) && (
                <div className="flex justify-between text-green-600">
                  <span>Discount</span>
                  <span className="font-medium">
                    -{currency} {items.reduce((s, i) => s + (Number(i.discount) || 0) * i.quantity, 0).toFixed(2)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-gray-600">
                <span>Tax ({shopTaxRate}%)</span>
                <span className="font-medium">{currency} {transactionTax.toFixed(2)}</span>
              </div>
              {extraCharge && (
                <div className="flex justify-between text-gray-600">
                  <span>{extraCharge.label}</span>
                  <span className="font-medium">{currency} {extraCharge.amount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-bold text-sm pt-1.5 border-t border-gray-200">
                <span>Total</span>
                <span className="text-primary">{currency} {Number(transaction.total).toFixed(2)}</span>
              </div>

              {/* Payment method (hidden when the shop turns it off) */}
              {primaryShop?.receipt_show_payment === false ? null : transaction.paymentMethod !== 'split' ? (
                <>
                  <div className="flex justify-between text-gray-500 text-[11px] pt-0.5">
                    <span>Payment</span>
                    <span className="capitalize font-medium">{transaction.paymentMethod}</span>
                  </div>
                  {transaction.paymentMethod === 'credit' && Number((transaction as any).amountPaid) > 0 && (
                    <>
                      <div className="flex justify-between text-gray-500 text-[11px]">
                        <span>Paid</span>
                        <span>{currency} {Number((transaction as any).amountPaid).toFixed(2)}</span>
                      </div>
                      <div className="flex justify-between text-gray-700 text-[11px] font-medium">
                        <span>Balance</span>
                        <span>{currency} {Number((transaction as any).outstandingBalance || 0).toFixed(2)}</span>
                      </div>
                    </>
                  )}
                </>
              ) : (
                <div className="pt-1 space-y-0.5 text-[11px]">
                  <p className="text-gray-500 font-medium">Split Payment</p>
                  {transaction.amountPaid > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Cash</span>
                      <span>{currency} {Number(transaction.amountPaid).toFixed(2)}</span>
                    </div>
                  )}
                  {(transaction as any).mpesaNewTotal > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">M-Pesa</span>
                      <span>{currency} {Number((transaction as any).mpesaNewTotal).toFixed(2)}</span>
                    </div>
                  )}
                  {(transaction as any).bankTotal > 0 && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">Bank</span>
                      <span>{currency} {Number((transaction as any).bankTotal).toFixed(2)}</span>
                    </div>
                  )}
                </div>
              )}

              {primaryShop?.receipt_show_payment !== false && transaction.paymentMethod === 'mpesa' && (transaction as any).mpesaTransId && (
                <div className="flex justify-between text-gray-500 text-[11px] pt-0.5">
                  <span>M-Pesa Ref</span>
                  <span className="font-mono font-medium">{(transaction as any).mpesaTransId}</span>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="bg-gray-50 px-3 py-2 text-center border-t border-gray-200">
              <p className="text-[11px] text-gray-400">{primaryShop?.receipt_footer || 'Thank you for your business!'}</p>
            </div>
          </div>
        </div>

        {/* Fixed action buttons */}
        <div className="px-4 pb-4 pt-2.5 space-y-2 shrink-0 border-t border-gray-100">
          <div className="grid grid-cols-3 gap-2">
            <Button variant="outline" size="sm" className="h-9 rounded-xl text-xs px-2" onClick={printThermal}>
              <Printer className="h-3.5 w-3.5 mr-1 shrink-0" />
              <span className="truncate">Print</span>
            </Button>
            <Button variant="outline" size="sm" className="h-9 rounded-xl text-xs px-2" onClick={generatePDF}>
              <Download className="h-3.5 w-3.5 mr-1 shrink-0" />
              <span className="truncate">PDF</span>
            </Button>
            <Button variant="outline" size="sm" className="h-9 rounded-xl text-xs px-2">
              <Mail className="h-3.5 w-3.5 mr-1 shrink-0" />
              <span className="truncate">Email</span>
            </Button>
          </div>
          <Button
            onClick={onNewTransaction}
            className="w-full h-10 rounded-xl bg-gradient-to-r from-primary to-purple-600 hover:opacity-90 font-semibold text-sm"
          >
            <Plus className="mr-1.5 h-4 w-4" /> New Transaction
          </Button>
        </div>

      </DialogContent>
    </Dialog>
  );
}
