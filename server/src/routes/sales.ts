import type { Express } from "express";
import { makeReggyPOSRequest } from "../config.js";
import {
  addHeldSaleRevision,
  buildHeldSaleRevision,
  extractSaleRecord,
  getEntityId,
  verifyPersistedHeldSaleUpdate,
  withSaleUpdateLock,
} from "../lib/held-sale-update.js";

// Authentication middleware to extract token from Authorization header
const extractToken = (req: any) => {
  const authHeader = req.headers.authorization;
  return authHeader && authHeader.startsWith('Bearer ') ? authHeader.substring(7) : null;
};

export function registerSalesRoutes(app: Express) {
  // Get sales returns with filtering
  app.get("/api/salereturns/filter", async (req, res) => {
    try {
      const { type, shopId, fromDate, toDate, status, paymentTag, attendantId, receiptNo, page, limit, paginated } = req.query;
      
      const params = new URLSearchParams();
      if (type) params.append('type', type as string);
      if (shopId) params.append('shopId', shopId as string);
      if (fromDate) params.append('fromDate', fromDate as string);
      if (toDate) params.append('toDate', toDate as string);
      if (status) params.append('status', status as string);
      if (paymentTag) params.append('paymentTag', paymentTag as string);
      if (attendantId) params.append('attendantId', attendantId as string);
      if (receiptNo) params.append('receiptNo', receiptNo as string);
      if (page) params.append('page', page as string);
      if (limit) params.append('limit', limit as string);
      if (paginated) params.append('paginated', paginated as string);

      const response = await makeReggyPOSRequest(`/salereturns/filter?${params.toString()}`, {
        method: 'GET',
        headers: {
          'Authorization': req.headers.authorization || '',
        },
      });

      res.json(response);
    } catch (error) {
      console.error("Error fetching sales returns:", error);
      res.status(500).json({ error: "Failed to fetch sales returns" });
    }
  });

  // Get sales returns analytics/report
  app.get("/api/analysis/report/returns", async (req, res) => {
    try {
      const { shopid, fromDate, toDate } = req.query;
      
      const params = new URLSearchParams();
      if (shopid) params.append('shopid', shopid as string);
      if (fromDate) params.append('fromDate', fromDate as string);
      if (toDate) params.append('toDate', toDate as string);

      const response = await makeReggyPOSRequest(`/analysis/report/returns?${params.toString()}`, {
        method: 'GET',
        headers: {
          'Authorization': req.headers.authorization || '',
        },
      });

      res.json(response);
    } catch (error) {
      console.error("Error fetching returns analytics:", error);
      res.status(500).json({ error: "Failed to fetch returns analytics" });
    }
  });

  // Delete a sales return
  app.delete("/api/salereturns/:id", async (req, res) => {
    try {
      const { id } = req.params;

      const response = await makeReggyPOSRequest(`/salereturns/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': req.headers.authorization || '',
        },
      });

      res.json(response);
    } catch (error) {
      console.error("Error deleting sales return:", error);
      res.status(500).json({ error: "Failed to delete sales return" });
    }
  });
  // =============================================================================
  // SALES MANAGEMENT ROUTES
  // =============================================================================
  
  // Get sales report analysis - GET /api/analysis/report/sales
  app.get("/api/analysis/report/sales", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const queryParams = new URLSearchParams(req.query as any);
      const endpoint = `/analysis/report/sales?${queryParams.toString()}`;
      
      const data = await makeReggyPOSRequest(endpoint, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      console.error("Sales report analysis error:", error);
      res.status(500).json({ error: "Failed to fetch sales report analysis" });
    }
  });
  
  // Get filtered sales data - GET /api/sales/filter
  app.get("/api/sales/filter", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      // Extract query parameters
      const {
        order = '',
        paymentTag = '',
        receiptNo = '',
        start = '',
        saleType = '',
        duedate = '',
        end = '',
        shopId = '',
        attendantId = '',
        attendantUsername = '',
        paymentType = '',
        customerId = '',
        customer = '',
        status = '',
        page = '1',
        limit = '50',
        paginated = 'true',
        production = 'false'
      } = req.query;

      // Build query string for ReggyPOS API
      const params = new URLSearchParams();
      
      // Only add parameters that have values to avoid empty strings
      if (order) params.append('order', order as string);
      // Always include paymentTag parameter, even if empty
      params.append('paymentTag', paymentTag as string);
      if (receiptNo) params.append('receiptNo', receiptNo as string);
      if (start) params.append('start', start as string);
      if (saleType) params.append('saleType', saleType as string);
      if (duedate) params.append('duedate', duedate as string);
      if (end) params.append('end', end as string);
      if (shopId) params.append('shopId', shopId as string);
      if (attendantId) params.append('attendantId', attendantId as string);
      if (attendantUsername) params.append('attendantUsername', attendantUsername as string);
      if (paymentType) params.append('paymentType', paymentType as string);
      if (customerId) params.append('customerId', customerId as string);
      if (customer) params.append('customer', customer as string);
      if (status) params.append('status', status as string);
      if (page) params.append('page', page as string);
      if (limit) params.append('limit', limit as string);
      // Always ensure paginated is true for proper response structure
      params.append('paginated', 'true');
      if (production) params.append('production', production as string);

      const data = await makeReggyPOSRequest(`/sales/filter?${params.toString()}`, {
        method: 'GET',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      });
      
      // Add cache-busting headers to response
      res.set({
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      });
      
      res.json(data);
    } catch (error: any) {
      console.error("Sales filter error:", error);
      
      let errorMessage = "Failed to fetch sales data";
      let statusCode = 500;
      
      if (error.responseBody) {
        try {
          const errorData = JSON.parse(error.responseBody);
          if (errorData.error) {
            errorMessage = errorData.error;
            statusCode = error.status || 400;
          }
        } catch (parseError) {
          errorMessage = error.message || errorMessage;
        }
      }
      
      res.status(statusCode).json({ error: errorMessage });
    }
  });

  // Get individual sale by ID - GET /api/sales/:id
  app.get("/api/sales/:id", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const saleId = req.params.id;
      console.log("Fetching sale:", saleId);

      const data = await makeReggyPOSRequest(`/sales/single/receipt/${saleId}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      // Some legacy ReggyPOS sale records do not include updatedAt. Expose a
      // deterministic proxy revision for those records so they can still be
      // safely resumed with a stale-write preflight instead of being blocked.
      return res.json(addHeldSaleRevision(data));
    } catch (error: any) {
      console.error("Sales fetch error:", error);
      
      let errorMessage = "Failed to fetch sale";
      let statusCode = 500;
      
      if (error.responseBody) {
        try {
          const errorData = JSON.parse(error.responseBody);
          if (errorData.error) {
            errorMessage = errorData.error;
            statusCode = error.status || 400;
          }
        } catch (parseError) {
          errorMessage = error.message || errorMessage;
        }
      }
      
      res.status(statusCode).json({ error: errorMessage });
    }
  });

  // Return sale transaction - POST /api/sales/:id/return
  app.post("/api/sales/:id/return", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const saleId = req.params.id;
      console.log("Returning sale:", saleId);

      const data = await makeReggyPOSRequest(`/sales/${saleId}/return`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(req.body)
      });
      
      res.json(data);
    } catch (error: any) {
      console.error("Sales return error:", error);
      
      let errorMessage = "Failed to return sale";
      let statusCode = 500;
      
      if (error.responseBody) {
        try {
          const errorData = JSON.parse(error.responseBody);
          if (errorData.error) {
            errorMessage = errorData.error;
            statusCode = error.status || 400;
          }
        } catch (parseError) {
          errorMessage = error.message || errorMessage;
        }
      }
      
      res.status(statusCode).json({ error: errorMessage });
    }
  });

  // Delete sale transaction - DELETE /api/sales/:id
  app.delete("/api/sales/:id", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const saleId = req.params.id;
      console.log("Deleting sale:", saleId);

      // Forward the audit context (reason / deletedBy) supplied by the client
      // so the upstream void endpoint can record who voided the sale and why.
      const data: any = await makeReggyPOSRequest(`/sales/void/sale/${saleId}`, {
        method: 'PUT',
        headers: { 'Authorization': `Bearer ${token}` },
        ...(req.body && Object.keys(req.body).length > 0
          ? { body: JSON.stringify(req.body) }
          : {}),
      });

      // A write must never silently report success when upstream rejected it.
      if (data && data.success === false) {
        const statusCode = data.httpStatus || 502;
        console.error("Sale void rejected by upstream:", JSON.stringify(data));
        return res.status(statusCode).json({
          error: data.error || data.message || "Failed to delete sale",
          details: data,
        });
      }

      res.json(data);
    } catch (error: any) {
      console.error("Sales delete error:", error);
      
      let errorMessage = "Failed to delete sale";
      let statusCode = 500;
      
      if (error.responseBody) {
        try {
          const errorData = JSON.parse(error.responseBody);
          if (errorData.error) {
            errorMessage = errorData.error;
            statusCode = error.status || 400;
          }
        } catch (parseError) {
          errorMessage = error.message || errorMessage;
        }
      }
      
      res.status(statusCode).json({ error: errorMessage });
    }
  });
  
  // Create sales transaction - POST to /sales endpoint
  app.post("/api/sales", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      // Validate required fields
      if (!req.body.shopId || req.body.shopId === "") {
        return res.status(400).json({ error: "shopId is required" });
      }

      // Add attendantId if missing (extract from token context or request)
      if (!req.body.attendantId) {
        // Try to get attendantId from request headers or context
        const attendantId = req.headers['x-attendant-id'] || req.body.attendantId;
        if (attendantId) {
          req.body.attendantId = attendantId;
        }
      }

      console.log("Sales transaction data:", JSON.stringify(req.body, null, 2));

      const data: any = await makeReggyPOSRequest("/sales", {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(req.body)
      });

      // A write must never silently report success when upstream rejected it.
      // makeReggyPOSRequest now surfaces definitive upstream errors as
      // { success:false, httpStatus, ... } instead of masking them as [].
      if (data && data.success === false) {
        const statusCode = data.httpStatus || 502;
        console.error("Sales transaction rejected by upstream:", JSON.stringify(data));
        return res.status(statusCode).json({
          error: data.error || data.message || "Failed to create sales transaction",
          details: data,
        });
      }

      res.json(data);
    } catch (error: any) {
      console.error("Sales transaction error:", error);
      console.error("Error details:", error.message);
      
      // Try to extract the actual ReggyPOS API error message
      let errorMessage = "Failed to create sales transaction";
      let statusCode = 500;
      
      if (error.responseBody) {
        try {
          const errorData = JSON.parse(error.responseBody);
          if (errorData.error) {
            errorMessage = errorData.error;
            statusCode = error.status || 400;
          }
        } catch (parseError) {
          // If parsing fails, use the original error message
          errorMessage = error.message || errorMessage;
        }
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      res.status(statusCode).json({ 
        error: errorMessage,
        details: error.message 
      });
    }
  });

  // Get sales transactions
  app.get("/api/sales/filter", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const queryParams = new URLSearchParams(req.query as any);
      const endpoint = `/sales/filter?${queryParams.toString()}`;
      
      const data = await makeReggyPOSRequest(endpoint, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      console.error("Sales filter error:", error);
      res.status(500).json({ error: "Failed to fetch sales transactions" });
    }
  });

  // Get single sales transaction
  app.get("/api/sales/single/receipt/:id", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const { id } = req.params;
      const data = await makeReggyPOSRequest(`/sales/single/receipt/${id}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch sales transaction" });
    }
  });

  // Process sale returns
  app.post("/api/salereturns", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const { saleid, attendantId, shopId, items, reason, deleteReceipt } = req.body;
      
      if (!saleid || !attendantId || !shopId || !items || !Array.isArray(items)) {
        return res.status(400).json({ error: 'Missing required fields: saleid, attendantId, shopId, items' });
      }

      const returnPayload = {
        saleid,
        attendantId,
        shopId,
        items,
        reason: reason || 'Return processed',
        deleteReceipt: deleteReceipt || false
      };

      console.log("Processing return with payload:", JSON.stringify(returnPayload, null, 2));

      const data = await makeReggyPOSRequest('/salereturns', {
        method: 'POST',
        headers: { 
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(returnPayload)
      });

      res.json(data);
    } catch (error: any) {
      console.error('Error processing return:', error);
      
      let errorMessage = "Failed to process return";
      let statusCode = 500;
      
      if (error.responseBody) {
        try {
          const errorData = JSON.parse(error.responseBody);
          if (errorData.error) {
            errorMessage = errorData.error;
            statusCode = error.status || 400;
          }
        } catch (parseError) {
          errorMessage = error.message || errorMessage;
        }
      }
      
      res.status(statusCode).json({ error: errorMessage });
    }
  });

  // Update sales transaction
  app.put("/api/sales/:id", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const { id } = req.params;
      const {
        expectedStatus,
        expectedUpdatedAt,
        expectedHeldSaleRevision,
        expectedItemInventories,
        expectedItemQuantities,
        ...updateBody
      } = req.body || {};

      // Keep the revision preflight, upstream write, and authoritative
      // verification in one per-sale critical section. This prevents two
      // requests handled by this server process from both passing the same
      // preflight and then overwriting each other.
      return await withSaleUpdateLock(id, async () => {
        if (expectedStatus) {
          if (!expectedUpdatedAt && !expectedHeldSaleRevision) {
            return res.status(409).json({
              error: "This held sale has no revision and cannot be edited safely. Reload it before continuing.",
            });
          }

          const currentResponse: any = await makeReggyPOSRequest(`/sales/single/receipt/${id}`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Cache-Control': 'no-cache, no-store, must-revalidate',
            },
            cache: 'no-store',
          });
          const currentSale = extractSaleRecord(currentResponse);

          if (!currentSale || getEntityId(currentSale._id || currentSale.id) !== String(id)) {
            return res.status(404).json({ error: "Sale could not be found" });
          }

          const currentShopId = getEntityId(currentSale.shopId);
          const requestedShopId = getEntityId(updateBody.shopId);
          if (
            currentShopId &&
            requestedShopId &&
            currentShopId !== requestedShopId
          ) {
            return res.status(403).json({ error: "Sale does not belong to this shop" });
          }

          // A previous PUT can reach the authoritative backend even when this
          // proxy times out while confirming it. On the cashier's next retry,
          // the revision is therefore stale even though the stored sale already
          // equals the requested cart. Treat that exact-content replay as an
          // idempotent success; never perform a second write. If any persisted
          // field differs, the normal stale-write rejection remains in force.
          const alreadyApplied = verifyPersistedHeldSaleUpdate({
            saleId: id,
            expectedHeldSaleRevision: buildHeldSaleRevision(currentSale),
            expectedItemInventories,
            expectedItemQuantities,
            updateBody,
            persistedSale: currentSale,
          }).ok;
          const respondAlreadyApplied = () =>
            res.json({
              success: true,
              sale: addHeldSaleRevision(currentSale),
              message: "Sale update was already applied",
              recovered: true,
            });

          if (currentSale.status !== expectedStatus) {
            if (alreadyApplied) {
              return respondAlreadyApplied();
            }
            return res.status(409).json({
              error: `This sale is no longer ${expectedStatus}. Refresh the sales list before continuing.`,
            });
          }
          if (expectedUpdatedAt && !currentSale.updatedAt) {
            return res.status(409).json({
              error: "The current held sale revision is unavailable. Reload it before continuing.",
            });
          }
          if (
            expectedUpdatedAt &&
            String(currentSale.updatedAt) !== String(expectedUpdatedAt)
          ) {
            if (alreadyApplied) {
              return respondAlreadyApplied();
            }
            return res.status(409).json({
              error: "This held sale changed after it was opened. Reload it before saving.",
            });
          }
          if (
            !expectedUpdatedAt &&
            expectedHeldSaleRevision &&
            buildHeldSaleRevision(currentSale) !== expectedHeldSaleRevision
          ) {
            if (alreadyApplied) {
              return respondAlreadyApplied();
            }
            return res.status(409).json({
              error: "This held sale changed after it was opened. Reload it before saving.",
            });
          }
        }

        const data: any = await makeReggyPOSRequest(`/sales/${id}`, {
          method: 'PUT',
          headers: { 'Authorization': `Bearer ${token}` },
          body: JSON.stringify(updateBody)
        });

        // A write must never silently report success when upstream rejected it.
        if (data && data.success === false) {
          const statusCode = data.httpStatus || 502;
          console.error("Sale update rejected by upstream:", JSON.stringify(data));
          return res.status(statusCode).json({
            error: data.error || data.message || "Failed to update sales transaction",
            details: data,
          });
        }

        let updatedSale = extractSaleRecord(data);
        let heldSaleVerification:
          | ReturnType<typeof verifyPersistedHeldSaleUpdate>
          | null = null;

        const fetchFreshSale = async () => {
          const refreshedResponse: any = await makeReggyPOSRequest(`/sales/single/receipt/${id}`, {
            method: 'GET',
            headers: {
              'Authorization': `Bearer ${token}`,
              'Cache-Control': 'no-cache, no-store, must-revalidate',
            },
            cache: 'no-store',
          });
          return extractSaleRecord(refreshedResponse);
        };

        if (expectedStatus) {
          // Some ReggyPOS deployments acknowledge the PUT before the updated
          // record is visible to the receipt read. Poll briefly, but accept only
          // after a fresh read actually matches the requested persisted state.
          const verificationDelays = [0, 150, 400, 800];
          for (const delayMs of verificationDelays) {
            if (delayMs > 0) {
              await new Promise((resolve) => setTimeout(resolve, delayMs));
            }
            updatedSale = await fetchFreshSale();
            if (!updatedSale || getEntityId(updatedSale._id || updatedSale.id) !== String(id)) {
              heldSaleVerification = null;
              continue;
            }
            heldSaleVerification = verifyPersistedHeldSaleUpdate({
              saleId: id,
              expectedUpdatedAt,
              expectedHeldSaleRevision,
              expectedItemInventories,
              expectedItemQuantities,
              updateBody,
              persistedSale: updatedSale,
            });
            if (heldSaleVerification.ok) break;
          }
        } else if (!updatedSale) {
          updatedSale = await fetchFreshSale();
        }

        if (!updatedSale || getEntityId(updatedSale._id || updatedSale.id) !== String(id)) {
          return res.status(502).json({
            error: "The sale update could not be confirmed. Your cart is still open; refresh the sales list before retrying.",
          });
        }

        if (expectedStatus) {
          if (!heldSaleVerification || "mismatches" in heldSaleVerification) {
            const mismatches =
              heldSaleVerification && "mismatches" in heldSaleVerification
                ? heldSaleVerification.mismatches
                : ["authoritative sale"];
            console.error(
              `Held sale ${id} failed persistence verification: ${mismatches.join(", ")}`,
            );
            return res.status(502).json({
              error: "The held sale update was not fully confirmed. Your cart is still open; refresh the sales list before retrying.",
              code: "HELD_SALE_UPDATE_NOT_CONFIRMED",
              mismatches,
            });
          }
        }

        return res.json({
          success: true,
          sale: updatedSale,
          message: data?.message || "Sale updated successfully",
        });
      });
    } catch (error: any) {
      console.error("Sales update error:", error);
      res.status(500).json({ error: "Failed to update sales transaction" });
    }
  });

  app.get("/api/sales/shop/onlineorders/:shopId", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const { shopId } = req.params;
      const queryParams = new URLSearchParams(req.query as any);
      console.log(queryParams);

      const data = await makeReggyPOSRequest(`/sales/orders/sale/online?shop=${shopId}&${queryParams}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch sales transaction" });
    }
  });

  // Void sales transaction
  app.delete("/api/sales/void/sale/:id", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const { id } = req.params;
      const data = await makeReggyPOSRequest(`/sales/void/sale/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to void sales transaction" });
    }
  });

  // Get product sales
  app.get("/api/sales/product/filter", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const queryParams = new URLSearchParams(req.query as any);
      const endpoint = `/sales/product/filter?${queryParams.toString()}`;
      
      const data = await makeReggyPOSRequest(endpoint, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch product sales" });
    }
  });

  // Get sales summary by dates
  app.get("/api/sales/summary/bydates", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const queryParams = new URLSearchParams(req.query as any);
      const endpoint = `/sales/summary/bydates?${queryParams.toString()}`;
      
      const data = await makeReggyPOSRequest(endpoint, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch sales summary" });
    }
  });

  // Get discount reports
  app.get("/api/sales/discount/reports", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const queryParams = new URLSearchParams(req.query as any);
      const endpoint = `/sales/discount/reports?${queryParams.toString()}`;
      
      const data = await makeReggyPOSRequest(endpoint, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch discount reports" });
    }
  });

  // Get shop sales
  app.get("/api/sales/shops/sales", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const queryParams = new URLSearchParams(req.query as any);
      const endpoint = `/sales/shops/sales?${queryParams.toString()}`;
      
      const data = await makeReggyPOSRequest(endpoint, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch shop sales" });
    }
  });

  // Get monthly analysis
  app.get("/api/sales/product/month/analysis", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const queryParams = new URLSearchParams(req.query as any);
      const endpoint = `/sales/product/month/analysis?${queryParams.toString()}`;
      
      const data = await makeReggyPOSRequest(endpoint, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch monthly analysis" });
    }
  });

  // Create online sales order
  app.post("/api/sales/orders/sale/online", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const data = await makeReggyPOSRequest("/sales/orders/sale/online", {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: JSON.stringify(req.body)
      });
      
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to create online sales order" });
    }
  });

  // Get online sales orders
  app.get("/api/sales/orders/sale/online", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const queryParams = new URLSearchParams(req.query as any);
      const endpoint = `/sales/orders/sale/online?${queryParams.toString()}`;
      
      const data = await makeReggyPOSRequest(endpoint, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch online sales orders" });
    }
  });

  // Send receipt via email (uses Brevo credentials from ReggyPOS API)
  app.post("/api/sales/email-receipt", async (req, res) => {
    try {
      const { toEmail, receiptHtml, receiptNo, shopName, shopEmail, customerName, pdfBase64 } = req.body;

      if (!toEmail || !receiptHtml) {
        return res.status(400).json({ success: false, error: "Email address and receipt data are required" });
      }

      // Fetch Brevo credentials from ReggyPOS API
      const emailConfig: any = await makeReggyPOSRequest("/settings?type=EMAIL_CONFIG", { method: "GET" });

      const apiKey = emailConfig?.BREVO_API_KEY;
      const verifiedSenderEmail = emailConfig?.BREVO_SENDER_EMAIL || "";

      if (!apiKey) {
        return res.status(503).json({ success: false, error: "Email service credentials not available" });
      }

      const emailPayload: any = {
        sender: { name: shopName || "ReggyPOS POS", email: verifiedSenderEmail },
        to: [{ email: toEmail, name: customerName || toEmail }],
        subject: `Your Receipt #${receiptNo} from ${shopName}`,
        htmlContent: receiptHtml,
      };

      // Use shop's receipt email as reply-to if available
      if (shopEmail) {
        emailPayload.replyTo = { email: shopEmail, name: shopName };
      }

      // Attach PDF if generated on client
      if (pdfBase64) {
        emailPayload.attachment = [
          {
            content: pdfBase64,
            name: `Receipt-${receiptNo}.pdf`,
          },
        ];
      }

      const brevoRes = await fetch("https://api.brevo.com/v3/smtp/email", {
        method: "POST",
        headers: {
          "api-key": apiKey,
          "Content-Type": "application/json",
          "Accept": "application/json",
        },
        body: JSON.stringify(emailPayload),
      });

      if (!brevoRes.ok) {
        const errBody = await brevoRes.text();
        console.error("Brevo send error:", errBody);
        return res.status(500).json({ success: false, error: "Failed to send email via Brevo" });
      }

      res.json({ success: true, message: "Receipt sent successfully" });
    } catch (error: any) {
      console.error("Email receipt error:", error);
      res.status(500).json({ success: false, error: error.message || "Failed to send email" });
    }
  });

  // Delete online sales order
  app.delete("/api/sales/orders/sale/online/:id", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) {
        return res.status(401).json({ error: "Authorization token required" });
      }

      const { id } = req.params;
      const data = await makeReggyPOSRequest(`/sales/orders/sale/online/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to delete online sales order" });
    }
  });

  // Product-wise sales report
  app.get("/api/sales/products/reports", async (req, res) => {
    try {
      const token = extractToken(req);
      if (!token) return res.status(401).json({ error: "Authorization token required" });
      const queryParams = new URLSearchParams(req.query as any);
      // The API expects the shop as "shop"; the web client sends "shopId".
      if (!queryParams.get("shop") && queryParams.get("shopId")) queryParams.set("shop", queryParams.get("shopId")!);
      // Empty filters (e.g. saleType=) would override the API's defaults and match nothing.
      for (const [k, v] of [...queryParams.entries()]) if (v === "") queryParams.delete(k);
      const endpoint = `/sales/products/reports?${queryParams.toString()}`;
      const data = await makeReggyPOSRequest(endpoint, { headers: { 'Authorization': `Bearer ${token}` } });
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: "Failed to fetch product sales report" });
    }
  });
}