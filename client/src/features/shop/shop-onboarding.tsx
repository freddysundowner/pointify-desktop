import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { ArrowRight, Store, CheckCircle, ShoppingCart, Pill, Utensils, Wrench, Shirt, Cpu, Scissors, BedDouble, Warehouse, Coffee, BookOpen, Car, Sprout, Gem } from "lucide-react";
import { AuthShell, AuthHeading } from "@/components/brand/auth-shell";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/features/auth/useAuth";
import { apiCall } from "@/lib/api-config";
import AddressInput from "@/components/ui/address-input";
import { queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";

const CURRENCIES: [string, string][] = [
  ["USD", "US Dollar"], ["EUR", "Euro"], ["GBP", "British Pound"], ["CAD", "Canadian Dollar"], ["AUD", "Australian Dollar"],
  ["AED", "UAE Dirham"], ["INR", "Indian Rupee"], ["PKR", "Pakistani Rupee"], ["BDT", "Bangladeshi Taka"], ["PHP", "Philippine Peso"],
  ["IDR", "Indonesian Rupiah"], ["MYR", "Malaysian Ringgit"], ["NGN", "Nigerian Naira"], ["GHS", "Ghanaian Cedi"], ["ZAR", "South African Rand"],
  ["KES", "Kenyan Shilling"], ["UGX", "Ugandan Shilling"], ["TZS", "Tanzanian Shilling"], ["RWF", "Rwandan Franc"], ["EGP", "Egyptian Pound"],
  ["SAR", "Saudi Riyal"], ["TRY", "Turkish Lira"], ["BRL", "Brazilian Real"], ["MXN", "Mexican Peso"],
];
const REGION_CURRENCY: Record<string, string> = {
  US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", AE: "AED", IN: "INR", PK: "PKR", BD: "BDT", PH: "PHP", ID: "IDR", MY: "MYR",
  NG: "NGN", GH: "GHS", ZA: "ZAR", KE: "KES", UG: "UGX", TZ: "TZS", RW: "RWF", EG: "EGP", SA: "SAR", TR: "TRY", BR: "BRL", MX: "MXN",
  DE: "EUR", FR: "EUR", ES: "EUR", IT: "EUR", NL: "EUR", IE: "EUR", PT: "EUR", BE: "EUR", AT: "EUR", FI: "EUR",
};
/** Currency for the browser's region, so most owners don't have to change it. */
function defaultCurrency(): string {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region || "";
    return REGION_CURRENCY[region] || "USD";
  } catch {
    return "USD";
  }
}
/** Icon for a business type name. */
function businessIcon(name: string = "") {
  const n = name.toLowerCase();
  if (/super|grocer|mini.?mart|retail|shop|store/.test(n)) return /super|grocer/.test(n) ? ShoppingCart : Store;
  if (/pharm|chemist|clinic|health/.test(n)) return Pill;
  if (/restaurant|hotel|food|bar|cafe/.test(n)) return /cafe|coffee/.test(n) ? Coffee : Utensils;
  if (/hardware|tool|construct/.test(n)) return Wrench;
  if (/cloth|fashion|boutique|apparel/.test(n)) return Shirt;
  if (/electr|phone|computer/.test(n)) return Cpu;
  if (/salon|beauty|barber|spa|cosmetic/.test(n)) return Scissors;
  if (/guest|lodg|hostel|bnb/.test(n)) return BedDouble;
  if (/whole|distrib|warehouse/.test(n)) return Warehouse;
  if (/book|station/.test(n)) return BookOpen;
  if (/auto|car|spare|motor/.test(n)) return Car;
  if (/agro|farm|vet/.test(n)) return Sprout;
  if (/jewel/.test(n)) return Gem;
  return Store;
}

interface ShopCategory {
  _id: string;
  name: string;
}

export default function ShopOnboarding() {
  const [, setLocation] = useLocation();
  const [isLoading, setIsLoading] = useState(false);
  const { admin, updateAdmin } = useAuth();
  const { toast } = useToast();
  
  const [formData, setFormData] = useState({
    name: "",
    category: "",
    address: "",
    currency: defaultCurrency(),
    allowOnlineSelling: false,
  });
  const [placeDetails, setPlaceDetails] = useState<{
    address: string;
    placeId?: string;
    coordinates?: { lat: number; lng: number };
    name?: string;
    formatted_address?: string;
  } | null>(null);

  // Fetch shop categories from API
  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: ['/api/shop/category'],
  });

  const handleInputChange = (field: string, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleAddressChange = (address: string, placeDetails?: any) => {
    console.log('Address changed:', address, placeDetails);
    setFormData(prev => ({
      ...prev,
      address
    }));
    if (placeDetails && placeDetails.coordinates) {
      console.log('Place details with coordinates:', placeDetails);
      setPlaceDetails(placeDetails);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.name || !formData.address) {
      toast({
        title: "Missing Fields",
        description: "Please fill in all required fields.",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);

    try {
      const shopData = {
        name: formData.name,
        shopCategoryId: formData.category || null,
        address: formData.address,
        currency: formData.currency,
        allowOnlineSelling: formData.allowOnlineSelling,
        adminId: admin?._id,
        ...(placeDetails?.coordinates && {
          latitude: placeDetails.coordinates.lat,
          longitude: placeDetails.coordinates.lng,
        }),
      };

      console.log('Submitting shop data:', shopData);

      const response = await apiCall("/api/shop", {
        method: "POST",
        body: JSON.stringify(shopData),
      });
      
      const newShop = await response.json();

      // Update admin with new primary shop
      if (newShop && newShop._id && admin) {
        const updatedAdmin = { ...admin, primaryShop: newShop._id };
        updateAdmin(updatedAdmin);
        
        // Update primary shop on server
        try {
          const updateResponse = await apiCall(`/api/admin/${admin?._id}`, {
            method: "PATCH",
            body: JSON.stringify({ primaryShop: newShop._id }),
          });
          
          if (updateResponse.ok) {
            console.log('Admin updated with primary shop');
          }
        } catch (updateError) {
          console.error('Failed to update admin primaryShop:', updateError);
          // Don't fail the whole process if admin update fails
        }
      }

      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: ["shops"] });
      queryClient.invalidateQueries({ queryKey: ["admin"] });

      toast({
        title: "Shop Created",
        description: "Your primary shop has been created successfully!",
        variant: "default",
      });

      // Navigate to dashboard after successful creation
      setLocation('/dashboard');

    } catch (error) {
      console.error("Error creating shop:", error);
      toast({
        title: "Error",
        description: "Failed to create shop. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthShell>
      <div className="mb-6 flex items-center gap-2 text-xs font-semibold">
        <span className="flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">
          <CheckCircle className="h-3.5 w-3.5" /> Your account
        </span>
        <span className="h-px w-6 bg-ink-200" />
        <span className="rounded-full bg-purple-600 px-3 py-1 text-white">2 · Your shop</span>
      </div>
      <AuthHeading
        title={`Welcome${admin?.username ? `, ${String(admin.username).split(" ")[0]}` : ""}! Let's set up your shop`}
        subtitle="This is your main location. You can add more shops and warehouses later."
      />
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="name" className="text-ink-700">Shop name</Label>
          <Input id="name" type="text" value={formData.name} onChange={(e) => handleInputChange("name", e.target.value)} placeholder="e.g. Sunrise Mini Mart" required className="h-12" autoFocus />
        </div>

        {(categories as ShopCategory[])?.length > 0 && (
          <div className="space-y-2">
            <Label className="text-ink-700">Type of business</Label>
            <div className="grid grid-cols-3 gap-2">
              {(categories as ShopCategory[]).slice(0, 9).map((category) => {
                const Icon = businessIcon(category.name);
                const selected = formData.category === category._id;
                return (
                  <button
                    key={category._id}
                    type="button"
                    onClick={() => handleInputChange("category", category._id)}
                    className={`flex flex-col items-center gap-2 rounded-xl border p-3 text-center text-xs font-semibold transition-all ${
                      selected ? "border-purple-500 bg-purple-50 text-purple-800 ring-4 ring-purple-500/10" : "border-border bg-card text-ink-600 hover:border-purple-200 hover:bg-purple-50/40"
                    }`}
                  >
                    <Icon className={`h-5 w-5 ${selected ? "text-purple-600" : "text-ink-400"}`} />
                    <span className="leading-tight">{category.name}</span>
                  </button>
                );
              })}
            </div>
            {(categories as ShopCategory[]).length > 9 && (
              <Select value={formData.category} onValueChange={(value) => handleInputChange("category", value)}>
                <SelectTrigger className="h-11"><SelectValue placeholder="More business types…" /></SelectTrigger>
                <SelectContent>
                  {(categories as ShopCategory[]).map((category) => (
                    <SelectItem key={category._id} value={category._id}>{category.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <div className="space-y-2">
            <Label htmlFor="address" className="text-ink-700">Address</Label>
            <AddressInput id="address" value={formData.address} onChange={handleAddressChange} placeholder="Street, town" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="currency" className="text-ink-700">Currency</Label>
            <Select value={formData.currency} onValueChange={(value) => handleInputChange("currency", value)}>
              <SelectTrigger className="h-10"><SelectValue /></SelectTrigger>
              <SelectContent>
                {CURRENCIES.map(([code, name]) => (
                  <SelectItem key={code} value={code}>{code} · {name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <label htmlFor="allowOnlineSelling" className="flex cursor-pointer items-center justify-between rounded-xl border border-border bg-card px-4 py-3">
          <div>
            <div className="text-sm font-semibold text-ink">Sell online too</div>
            <div className="text-xs text-ink-500">Show this shop's products in the online catalogue.</div>
          </div>
          <Switch id="allowOnlineSelling" checked={formData.allowOnlineSelling} onCheckedChange={(checked) => handleInputChange("allowOnlineSelling", checked)} />
        </label>

        <Button type="submit" size="lg" className="w-full" disabled={isLoading}>
          {isLoading ? "Creating your shop…" : "Create shop & open dashboard"}
          {!isLoading && <ArrowRight className="h-4 w-4" />}
        </Button>
      </form>
    </AuthShell>
  );
}