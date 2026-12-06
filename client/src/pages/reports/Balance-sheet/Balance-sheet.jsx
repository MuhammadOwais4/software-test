import React, { useState, useEffect } from "react";
import { Calendar, RefreshCw, Printer } from "lucide-react";

function BalanceSheet() {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  
  const [vendors, setVendors] = useState([]);
  const [loadingVendors, setLoadingVendors] = useState(false);
  
  const [currentAssets, setCurrentAssets] = useState([]);
  const [fixedAssets, setFixedAssets] = useState([]);
  const [otherAssets, setOtherAssets] = useState([]);
  
  const [currentLiabilities, setCurrentLiabilities] = useState([]);
  const [longTermLiabilities, setLongTermLiabilities] = useState([]);
  
  const [equity, setEquity] = useState([]);
  
  const [closingStock, setClosingStock] = useState(0);
  const [netProfit, setNetProfit] = useState(null); // null = not loaded yet

  const [totalCurrentAssets, setTotalCurrentAssets] = useState(0);
  const [totalFixedAssets, setTotalFixedAssets] = useState(0);
  const [totalOtherAssets, setTotalOtherAssets] = useState(0);
  const [totalAssets, setTotalAssets] = useState(0);
  
  const [totalCurrentLiabilities, setTotalCurrentLiabilities] = useState(0);
  const [totalLongTermLiabilities, setTotalLongTermLiabilities] = useState(0);
  const [totalLiabilities, setTotalLiabilities] = useState(0);
  
  const [totalEquity, setTotalEquity] = useState(0);
  const [totalLiabilitiesEquity, setTotalLiabilitiesEquity] = useState(0);

  useEffect(() => {
    const today = new Date().toISOString().split("T")[0];
    const firstDayOfYear = new Date(new Date().getFullYear(), 0, 1).toISOString().split("T")[0];
    setStartDate(firstDayOfYear);
    setEndDate(today);
  }, []);

  useEffect(() => {
    if (startDate && endDate) {
      loadVendors();
    }
  }, [startDate, endDate]);

  useEffect(() => {
    if (startDate && endDate && vendors.length >= 0) {
      loadBalanceSheetData();
    }
  }, [startDate, endDate, vendors]);

  const loadVendors = async () => {
    try {
      setLoadingVendors(true);
      console.log("📋 Loading vendors from liabilities...");
      
      const response = await fetch(`${import.meta.env.VITE_API_ORIGIN}/api/chart-of-accounts/liabilities`);
      const data = await response.json();
      
      if (!data.success) {
        throw new Error("Failed to fetch liabilities");
      }

      const liabilities = data.data || [];
      const vendorList = liabilities.filter((liability) => liability.type === "PAYABLES");
      
      setVendors(vendorList);
      console.log(`✅ Loaded ${vendorList.length} vendors from liabilities`);
    } catch (err) {
      console.error("❌ Error loading vendors:", err);
      setVendors([]);
    } finally {
      setLoadingVendors(false);
    }
  };

  const loadClosingStock = async () => {
    try {
      console.log("📦 Fetching Closing Stock from /products/get-stock...");
      const response = await fetch(`${import.meta.env.VITE_API_ORIGIN}/api/products/get-stock`);
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      if (!data.success) { setClosingStock(0); return 0; }
      const products = data.data || [];
      const totalClosingStock = products.reduce((sum, product) => sum + (product.balanceAmount || 0), 0);
      console.log(`📦 Total Closing Stock: ${totalClosingStock}`);
      setClosingStock(totalClosingStock);
      return totalClosingStock;
    } catch (err) {
      console.error("❌ Error loading closing stock:", err);
      setClosingStock(0);
      return 0;
    }
  };

  // ✅ NEW: Fetch Net Profit/Loss from P&L API
  const loadNetProfit = async () => {
    try {
      console.log("📊 Fetching Net Profit/Loss from P&L API...");
      const response = await fetch(
        `${import.meta.env.VITE_API_ORIGIN}/api/profit-loss?fromDate=${startDate}&toDate=${endDate}`
      );
      if (!response.ok) throw new Error(`HTTP error! status: ${response.status}`);
      const data = await response.json();
      if (!data.success) {
        console.warn("❌ P&L API returned success: false");
        return 0;
      }
      const np = data.data?.summary?.netProfit || 0;
      console.log(`✅ Net Profit/Loss: ${np}`);
      setNetProfit(np);
      return np;
    } catch (err) {
      console.error("❌ Error loading Net Profit:", err);
      setNetProfit(0);
      return 0;
    }
  };

  // ✅ NEW: Fetch Tax Account Balances (WHT Payable + Advance Tax)
  const loadTaxAccountBalances = async () => {
    const TAX_CODES = [
      { code: "TAX-0025-PAY", name: "Withholding Tax 0.25% Payable", category: "Liabilities", type: "TAX-WHT-PAYABLE" },
      { code: "TAX-0050-PAY", name: "Withholding Tax 0.50% Payable", category: "Liabilities", type: "TAX-WHT-PAYABLE" },
      { code: "TAX-0100-PAY", name: "Withholding Tax 1% Payable",    category: "Liabilities", type: "TAX-WHT-PAYABLE" },
      { code: "TAX-ADV-0025", name: "Advance Tax 0.25%",             category: "Assets",      type: "TAX-ADVANCE"    },
      { code: "TAX-ADV-0050", name: "Advance Tax 0.50%",             category: "Assets",      type: "TAX-ADVANCE"    },
      { code: "TAX-ADV-0100", name: "Advance Tax 1%",                category: "Assets",      type: "TAX-ADVANCE"    },
    ];

    const results = [];

    for (const tax of TAX_CODES) {
      try {
        const params = new URLSearchParams({
          accountCode: tax.code,
          accountName: tax.name,
          fromDate: startDate,
          toDate: endDate,
        });
        const response = await fetch(
          `${import.meta.env.VITE_API_ORIGIN}/api/ledgers/account-ledger?${params}`
        );
        const data = await response.json();
        let balance = 0;
        if (data.success && data.data) {
          balance = Math.abs(data.data.summary?.closingBalance || 0);
        }
        if (balance > 0) {
          results.push({ ...tax, balance, isTaxAccount: true });
          console.log(`✅ Tax Account ${tax.code}: ${balance}`);
        }
      } catch (err) {
        console.error(`❌ Error loading tax account ${tax.code}:`, err);
      }
    }

    return results;
  };

  const loadBalanceSheetData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      console.log(`📊 Fetching Balance Sheet from ${startDate} to ${endDate}`);

      // Load closing stock, net profit, and tax accounts in parallel
      const [stockValue, netProfitValue, taxAccounts] = await Promise.all([
        loadClosingStock(),
        loadNetProfit(),
        loadTaxAccountBalances(),
      ]);

      const accountsResponse = await fetch(`${import.meta.env.VITE_API_ORIGIN}/api/ledgers/accounts`);
      const accountsData = await accountsResponse.json();
      
      if (!accountsData.success) throw new Error("Failed to fetch accounts");

      console.log(`✅ Loaded ${accountsData.count} accounts from ledger`);

      const currentAssetsList = [];
      const fixedAssetsList = [];
      const otherAssetsList = [];
      const currentLiabilitiesList = [];
      const longTermLiabilitiesList = [];
      const equityList = [];

      // Load vendor balances from ledger
      for (const vendor of vendors) {
        try {
          const params = new URLSearchParams({
            accountCode: vendor.code || "",
            accountName: vendor.name || "",
            fromDate: startDate,
            toDate: endDate,
          });

          const ledgerResponse = await fetch(
            `${import.meta.env.VITE_API_ORIGIN}/api/ledgers/account-ledger?${params}`
          );
          const ledgerData = await ledgerResponse.json();

          let vendorBalance = 0;
          if (ledgerData.success && ledgerData.data) {
            vendorBalance = Math.abs(ledgerData.data.summary?.closingBalance || 0);
          }
          if (vendorBalance === 0) vendorBalance = Math.abs(vendor.balance || 0);
          
          currentLiabilitiesList.push({
            code: vendor.code,
            name: `${vendor.name} (${vendor.code})`,
            originalName: vendor.name,
            type: 'PAYABLES',
            balance: vendorBalance,
            category: 'Liabilities',
            vendorInfo: vendor,
            isVendor: true
          });
        } catch (err) {
          console.error(`Error loading ledger for vendor ${vendor.name}:`, err);
          currentLiabilitiesList.push({
            code: vendor.code,
            name: `${vendor.name} (${vendor.code})`,
            originalName: vendor.name,
            type: 'PAYABLES',
            balance: 0,
            category: 'Liabilities',
            vendorInfo: vendor,
            isVendor: true
          });
        }
      }

      // ✅ Add WHT Payable accounts to Current Liabilities
      const whtAccounts = taxAccounts.filter(t => t.type === "TAX-WHT-PAYABLE");
      whtAccounts.forEach(wht => {
        currentLiabilitiesList.push({
          code: wht.code,
          name: wht.name,
          originalName: wht.name,
          type: wht.type,
          balance: wht.balance,
          category: 'Liabilities',
          isWHT: true
        });
        console.log(`✅ Added WHT Payable to Current Liabilities: ${wht.name} = ${wht.balance}`);
      });

      // ✅ Add Advance Tax accounts to Current Assets
      const advanceTaxAccounts = taxAccounts.filter(t => t.type === "TAX-ADVANCE");
      advanceTaxAccounts.forEach(adv => {
        currentAssetsList.push({
          code: adv.code,
          name: adv.name,
          originalName: adv.name,
          type: adv.type,
          balance: adv.balance,
          category: 'Assets',
          isAdvanceTax: true
        });
        console.log(`✅ Added Advance Tax to Current Assets: ${adv.name} = ${adv.balance}`);
      });

      // Process other accounts
      accountsData.data.forEach(account => {
        const balance = account.balance || 0;
        const absBalance = Math.abs(balance);
        
        // Skip vendor accounts (already loaded above)
        const isVendorAccount = account.category === 'Liabilities' && 
                               (account.type === 'PAYABLES' || account.type?.toLowerCase().includes('payable'));
        if (isVendorAccount) return;

        // Skip tax accounts (already added above)
        const isTaxAcc = account.code?.startsWith("TAX-");
        if (isTaxAcc) return;

        // Skip zero balance accounts
        if (absBalance === 0) return;

        let displayName = account.name || account.accountName || 'Unknown Account';
        
        if (account.category === 'Assets' && (account.type === 'RECEIVABLES' || account.type?.toLowerCase().includes('receivable'))) {
          displayName = `${displayName} (Customer)`;
        }

        const accountData = {
          code: account.code,
          name: displayName,
          originalName: account.name || account.accountName,
          type: account.type,
          balance: absBalance,
          category: account.category,
          isVendor: false
        };

        if (account.category === 'Assets') {
          const typeLower = (account.type || '').toLowerCase();
          if (typeLower.includes('inventory') || typeLower.includes('stock') ||
              typeLower.includes('raw material') || typeLower.includes('purchases')) {
            return;
          }
          if (typeLower.includes('current') || typeLower.includes('cash') || 
              typeLower.includes('bank') || typeLower.includes('receivable') ||
              typeLower === 'receivables') {
            currentAssetsList.push(accountData);
          } else {
            fixedAssetsList.push(accountData);
          }
        } else if (account.category === 'Liabilities') {
          const typeLower = (account.type || '').toLowerCase();
          if (typeLower.includes('current') || typeLower.includes('payable') ||
              typeLower.includes('short-term')) {
            currentLiabilitiesList.push(accountData);
          } else {
            longTermLiabilitiesList.push(accountData);
          }
        } else if (account.category === 'Equity') {
          equityList.push(accountData);
        }
      });

      // Add Closing Stock to Current Assets
      currentAssetsList.push({
        code: 'CLOSING_STOCK',
        name: 'Closing Stock (Inventory)',
        originalName: 'Closing Stock',
        type: 'INVENTORY',
        balance: stockValue,
        category: 'Assets',
        isClosingStock: true
      });

      // ✅ Add Net Profit/Loss to Equity list
      if (netProfitValue !== null) {
        equityList.push({
          code: 'NET_PROFIT',
          name: netProfitValue >= 0 ? 'Net Profit (Current Period)' : 'Net Loss (Current Period)',
          originalName: 'Net Profit/Loss',
          type: 'NET_PROFIT',
          balance: netProfitValue, // can be negative
          category: 'Equity',
          isNetProfit: true
        });
        console.log(`✅ Added Net Profit/Loss to Equity: ${netProfitValue}`);
      }

      setCurrentAssets(currentAssetsList);
      setFixedAssets(fixedAssetsList);
      setOtherAssets(otherAssetsList);
      setCurrentLiabilities(currentLiabilitiesList);
      setLongTermLiabilities(longTermLiabilitiesList);
      setEquity(equityList);

      // Calculate totals
      const currentAssetsTotal = currentAssetsList.reduce((sum, acc) => sum + acc.balance, 0);
      const fixedAssetsTotal = fixedAssetsList.reduce((sum, acc) => sum + acc.balance, 0);
      const assetsTotal = currentAssetsTotal + fixedAssetsTotal;

      const currentLiabilitiesTotal = currentLiabilitiesList.reduce((sum, acc) => sum + acc.balance, 0);
      const longTermLiabilitiesTotal = longTermLiabilitiesList.reduce((sum, acc) => sum + acc.balance, 0);
      const liabilitiesTotal = currentLiabilitiesTotal + longTermLiabilitiesTotal;

      // ✅ For equity total, use actual value (netProfit can be negative)
      const equityTotal = equityList.reduce((sum, acc) => sum + acc.balance, 0);
      const liabilitiesEquityTotal = liabilitiesTotal + equityTotal;

      setTotalCurrentAssets(currentAssetsTotal);
      setTotalFixedAssets(fixedAssetsTotal);
      setTotalOtherAssets(0);
      setTotalAssets(assetsTotal);

      setTotalCurrentLiabilities(currentLiabilitiesTotal);
      setTotalLongTermLiabilities(longTermLiabilitiesTotal);
      setTotalLiabilities(liabilitiesTotal);

      setTotalEquity(equityTotal);
      setTotalLiabilitiesEquity(liabilitiesEquityTotal);

      console.log("💰 Balance Sheet Totals:", {
        currentAssets: currentAssetsTotal,
        fixedAssets: fixedAssetsTotal,
        totalAssets: assetsTotal,
        currentLiabilities: currentLiabilitiesTotal,
        longTermLiabilities: longTermLiabilitiesTotal,
        totalLiabilities: liabilitiesTotal,
        equity: equityTotal,
        totalLiabilitiesEquity: liabilitiesEquityTotal,
        closingStock: stockValue,
        netProfit: netProfitValue,
        balanced: Math.abs(assetsTotal - liabilitiesEquityTotal) < 0.01
      });

    } catch (error) {
      console.error("❌ Error loading balance sheet:", error);
      setError(error.message || "Failed to load balance sheet");
    } finally {
      setLoading(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-PK', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(value || 0);
  };

  const formatDateRange = () => {
    if (!startDate || !endDate) return "";
    const start = new Date(startDate);
    const end = new Date(endDate);
    return `From ${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} to ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  };

  const handlePrint = () => window.print();

  const vendorCount = currentLiabilities.filter(l => l.isVendor).length;

  const rowStyle = (i, highlight) => ({
    display: "flex",
    justifyContent: "space-between",
    padding: "7px 15px 7px 0",
    borderBottom: "1px solid #ede9fe",
    backgroundColor: highlight || (i % 2 === 0 ? "#ffffff" : "#faf5ff"),
  });

  const amountStyle = (color = "#1f2937", bold = false) => ({
    fontSize: "15px",
    color,
    fontFamily: "monospace",
    minWidth: "120px",
    textAlign: "right",
    fontWeight: bold ? "700" : "normal",
  });

  const sectionBar = (gradient, shadow) => ({
    background: gradient,
    color: "white",
    fontWeight: "bold",
    padding: "12px 15px",
    fontSize: "17px",
    borderRadius: "8px",
    boxShadow: `0 4px 10px ${shadow}`,
    letterSpacing: "0.3px",
  });

  const subHeader = (bg, color) => ({
    background: bg,
    color,
    fontWeight: "700",
    padding: "8px 15px",
    marginTop: "14px",
    borderRadius: "6px 6px 0 0",
    borderLeft: `4px solid ${color}`,
  });

  const listWrap = {
    paddingLeft: "10px",
    paddingRight: "10px",
    lineHeight: "1.8",
    backgroundColor: "#ffffff",
    border: "1px solid #ede9fe",
    borderTop: "none",
  };

  const emptyText = { padding: "10px 15px", color: "#a78bfa", fontSize: "14px", fontStyle: "italic" };

  const totalRow = (bg, color) => ({
    display: "flex",
    justifyContent: "space-between",
    padding: "10px 15px",
    background: bg,
    color,
    fontWeight: "700",
    borderTop: `2px solid ${color}`,
    borderRadius: "0 0 6px 6px",
  });

  const assetBar = sectionBar("linear-gradient(90deg, #2563eb, #06b6d4)", "rgba(37,99,235,0.25)");
  const liabBar = sectionBar("linear-gradient(90deg, #db2777, #f97316)", "rgba(219,39,119,0.25)");

  return (
    <div style={{
      maxWidth: "1000px",
      margin: "0 auto",
      padding: "20px",
      fontFamily: "system-ui, -apple-system, sans-serif",
      background: "linear-gradient(135deg, #fdf4ff 0%, #eff6ff 50%, #ecfeff 100%)",
      borderRadius: "16px",
      minHeight: "100vh",
    }}>
      {/* Header Controls */}
      <div style={{
        marginBottom: "30px",
        padding: "20px",
        background: "linear-gradient(135deg, #6366f1, #8b5cf6, #ec4899)",
        borderRadius: "12px",
        boxShadow: "0 6px 16px rgba(139,92,246,0.35)",
      }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: "15px", flexWrap: "wrap" }}>
          <div style={{ flex: "1", minWidth: "200px" }}>
            <label style={{ display: "block", marginBottom: "8px", fontWeight: "600", color: "#ffffff", fontSize: "14px" }}>
              <Calendar style={{ width: "16px", height: "16px", display: "inline", marginRight: "5px" }} />
              Start Date:
            </label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)}
              style={{ width: "100%", padding: "10px 12px", border: "2px solid #c4b5fd", borderRadius: "8px", fontSize: "14px", fontWeight: "500", color: "#4c1d95", backgroundColor: "#ffffff", boxSizing: "border-box" }} />
          </div>
          <div style={{ flex: "1", minWidth: "200px" }}>
            <label style={{ display: "block", marginBottom: "8px", fontWeight: "600", color: "#ffffff", fontSize: "14px" }}>
              <Calendar style={{ width: "16px", height: "16px", display: "inline", marginRight: "5px" }} />
              End Date:
            </label>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)}
              style={{ width: "100%", padding: "10px 12px", border: "2px solid #c4b5fd", borderRadius: "8px", fontSize: "14px", fontWeight: "500", color: "#4c1d95", backgroundColor: "#ffffff", boxSizing: "border-box" }} />
          </div>
          <button onClick={() => { loadVendors(); loadBalanceSheetData(); }}
            disabled={loading || loadingVendors || !startDate || !endDate}
            style={{
              padding: "10px 20px",
              background: loading || loadingVendors ? "#9ca3af" : "linear-gradient(90deg, #0ea5e9, #2563eb)",
              color: "white", border: "none", borderRadius: "8px",
              cursor: loading || loadingVendors ? "not-allowed" : "pointer",
              fontWeight: "600", fontSize: "14px", display: "flex", alignItems: "center", gap: "8px",
              boxShadow: "0 3px 8px rgba(37,99,235,0.35)",
            }}>
            <RefreshCw style={{ width: "16px", height: "16px" }} />
            {loading || loadingVendors ? "Loading..." : "Refresh Data"}
          </button>
          <button onClick={handlePrint} disabled={loading || loadingVendors}
            style={{
              padding: "10px 20px",
              background: loading || loadingVendors ? "#9ca3af" : "linear-gradient(90deg, #10b981, #14b8a6)",
              color: "white", border: "none", borderRadius: "8px",
              cursor: loading || loadingVendors ? "not-allowed" : "pointer",
              fontWeight: "600", fontSize: "14px", display: "flex", alignItems: "center", gap: "8px",
              boxShadow: "0 3px 8px rgba(16,185,129,0.35)",
            }}>
            <Printer style={{ width: "16px", height: "16px" }} />
            Print
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div style={{ padding: "15px", backgroundColor: "#fee2e2", color: "#991b1b", border: "1px solid #fca5a5", borderRadius: "8px", marginBottom: "20px" }}>
          ⚠️ {error}
        </div>
      )}

      {/* Title */}
      <h2 style={{
        textAlign: "center",
        marginBottom: "5px",
        fontWeight: "800",
        fontSize: "30px",
        letterSpacing: "-0.5px",
        background: "linear-gradient(90deg, #7c3aed, #db2777, #f97316)",
        WebkitBackgroundClip: "text",
        WebkitTextFillColor: "transparent",
      }}>
        demo<br />Balance Sheet
      </h2>
      <p style={{ textAlign: "center", fontWeight: "600", fontSize: "14px", color: "#7c3aed", marginBottom: "40px" }}>
        {formatDateRange()}
      </p>

      {/* Loading */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "40px", color: "#7c3aed" }}>
          <div style={{ display: "inline-block", width: "40px", height: "40px", border: "4px solid #ede9fe", borderTop: "4px solid #db2777", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
          <style>{`@keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
          <p style={{ marginTop: "15px", fontWeight: "600" }}>Loading Balance Sheet...</p>
        </div>
      ) : (
        <>
          {/* ═══════════════════════════════════════════════════ */}
          {/* ASSETS SECTION */}
          {/* ═══════════════════════════════════════════════════ */}
          <div style={assetBar}>Assets</div>

          {/* Current Assets */}
          <div style={subHeader("#dbeafe", "#1e40af")}>
            Current Assets
          </div>
          <div style={listWrap}>
            {currentAssets.length > 0 ? currentAssets.map((asset, index) => {
              const special = asset.isClosingStock ? "#ecfdf5" : asset.isAdvanceTax ? "#eff6ff" : null;
              const highlighted = asset.isClosingStock || asset.isAdvanceTax;
              const color = asset.isClosingStock ? "#047857" : asset.isAdvanceTax ? "#1d4ed8" : "#1f2937";
              return (
                <div key={index} style={rowStyle(index, special)}>
                  <span style={{ fontSize: "15px", color: "#1f2937", fontWeight: highlighted ? "600" : "normal" }}>
                    {asset.name}
                    {asset.isClosingStock && <span style={{ fontSize: "11px", color: "#059669", marginLeft: "8px" }}>[From Products Stock]</span>}
                    {asset.isAdvanceTax && <span style={{ fontSize: "11px", color: "#1d4ed8", marginLeft: "8px" }}>[Advance Tax - Asset]</span>}
                  </span>
                  <span style={amountStyle(color, highlighted)}>
                    {formatCurrency(asset.balance)}
                  </span>
                </div>
              );
            }) : (
              <div style={emptyText}>No current assets</div>
            )}
          </div>
          <div style={totalRow("#eff6ff", "#1e3a8a")}>
            <span>Total Current Assets</span>
            <span style={{ fontFamily: "monospace" }}>{formatCurrency(totalCurrentAssets)}</span>
          </div>

          {/* Fixed Assets */}
          <div style={{ ...subHeader("#dbeafe", "#1e40af"), marginTop: "18px" }}>
            Fixed (Long-Term) Assets
          </div>
          <div style={listWrap}>
            {fixedAssets.length > 0 ? fixedAssets.map((asset, index) => (
              <div key={index} style={rowStyle(index)}>
                <span style={{ fontSize: "15px", color: "#1f2937" }}>{asset.name}</span>
                <span style={amountStyle()}>{formatCurrency(asset.balance)}</span>
              </div>
            )) : (
              <div style={emptyText}>No fixed assets</div>
            )}
          </div>
          <div style={totalRow("#eff6ff", "#1e3a8a")}>
            <span>Total Fixed Assets</span>
            <span style={{ fontFamily: "monospace" }}>{formatCurrency(totalFixedAssets)}</span>
          </div>

          {/* Total Assets */}
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            padding: "15px",
            background: "linear-gradient(90deg, #bbf7d0, #a7f3d0, #99f6e4)",
            color: "#065f46",
            fontWeight: "700",
            fontSize: "17px",
            marginTop: "18px",
            borderRadius: "8px",
            border: "2px solid #10b981",
            boxShadow: "0 3px 8px rgba(16,185,129,0.25)",
          }}>
            <span>TOTAL ASSETS</span>
            <span style={{ fontFamily: "monospace" }}>{formatCurrency(totalAssets)}</span>
          </div>

          {/* ═══════════════════════════════════════════════════ */}
          {/* LIABILITIES & EQUITY SECTION */}
          {/* ═══════════════════════════════════════════════════ */}
          <div style={{ ...liabBar, marginTop: "30px" }}>
            Liabilities and Owner's Equity
          </div>

          {/* Current Liabilities */}
          <div style={subHeader("#fce7f3", "#9d174d")}>
            Current Liabilities ({vendorCount} vendors)
          </div>
          <div style={listWrap}>
            {currentLiabilities.length > 0 ? currentLiabilities.map((liability, index) => {
              const special = liability.isVendor ? "#fff7ed" : liability.isWHT ? "#fdf4ff" : null;
              const highlighted = liability.isVendor || liability.isWHT;
              const color = liability.isVendor ? "#c2410c" : liability.isWHT ? "#9333ea" : "#1f2937";
              return (
                <div key={index} style={rowStyle(index, special)}>
                  <span style={{ fontSize: "15px", color: "#1f2937" }}>
                    {liability.name}
                    {liability.isVendor && <span style={{ fontSize: "11px", color: "#ea580c", marginLeft: "8px" }}>[Vendor Payable]</span>}
                    {liability.isWHT && <span style={{ fontSize: "11px", color: "#9333ea", marginLeft: "8px" }}>[WHT Payable]</span>}
                  </span>
                  <span style={amountStyle(color, highlighted)}>
                    {formatCurrency(liability.balance)}
                  </span>
                </div>
              );
            }) : (
              <div style={emptyText}>No current liabilities</div>
            )}
          </div>
          <div style={totalRow("#fdf2f8", "#9d174d")}>
            <span>Total Current Liabilities</span>
            <span style={{ fontFamily: "monospace" }}>{formatCurrency(totalCurrentLiabilities)}</span>
          </div>

          {/* Long-Term Liabilities */}
          {longTermLiabilities.length > 0 && (
            <>
              <div style={{ ...subHeader("#fce7f3", "#9d174d"), marginTop: "18px" }}>
                Long-Term Liabilities
              </div>
              <div style={listWrap}>
                {longTermLiabilities.map((liability, index) => (
                  <div key={index} style={rowStyle(index)}>
                    <span style={{ fontSize: "15px", color: "#1f2937" }}>{liability.name}</span>
                    <span style={amountStyle()}>{formatCurrency(liability.balance)}</span>
                  </div>
                ))}
              </div>
              <div style={totalRow("#fdf2f8", "#9d174d")}>
                <span>Total Long-Term Liabilities</span>
                <span style={{ fontFamily: "monospace" }}>{formatCurrency(totalLongTermLiabilities)}</span>
              </div>
            </>
          )}

          {/* Owner's Equity */}
          <div style={{ ...subHeader("#ede9fe", "#5b21b6"), marginTop: "18px" }}>
            Owner's Equity
          </div>
          <div style={listWrap}>
            {equity.length > 0 ? equity.map((eq, index) => {
              const special = eq.isNetProfit
                ? (eq.balance >= 0 ? "#ecfdf5" : "#fef2f2")
                : null;
              const profitColor = eq.balance >= 0 ? "#059669" : "#dc2626";
              return (
                <div key={index} style={rowStyle(index, special)}>
                  <span style={{ fontSize: "15px", color: "#1f2937", fontWeight: eq.isNetProfit ? "700" : "normal" }}>
                    {eq.name}
                    {eq.isNetProfit && (
                      <span style={{ fontSize: "11px", marginLeft: "8px", color: profitColor }}>
                        [{eq.balance >= 0 ? "Profit" : "Loss"} — from P&L]
                      </span>
                    )}
                  </span>
                  <span style={amountStyle(eq.isNetProfit ? profitColor : "#1f2937", eq.isNetProfit)}>
                    {eq.isNetProfit && eq.balance < 0 ? `(${formatCurrency(Math.abs(eq.balance))})` : formatCurrency(eq.balance)}
                  </span>
                </div>
              );
            }) : (
              <div style={emptyText}>No equity accounts</div>
            )}
          </div>
          <div style={totalRow("#f5f3ff", "#5b21b6")}>
            <span>Total Owner's Equity</span>
            <span style={{ fontFamily: "monospace", color: totalEquity < 0 ? "#dc2626" : "#5b21b6" }}>
              {totalEquity < 0 ? `(${formatCurrency(Math.abs(totalEquity))})` : formatCurrency(totalEquity)}
            </span>
          </div>

          {/* Total Liabilities & Equity */}
          <div style={{
            display: "flex",
            justifyContent: "space-between",
            padding: "15px",
            background: "linear-gradient(90deg, #fbcfe8, #fed7aa, #fde68a)",
            color: "#831843",
            fontWeight: "700",
            fontSize: "17px",
            marginTop: "18px",
            borderRadius: "8px",
            border: "2px solid #f472b6",
            boxShadow: "0 3px 8px rgba(244,114,182,0.25)",
          }}>
            <span>TOTAL LIABILITIES AND OWNER'S EQUITY</span>
            <span style={{ fontFamily: "monospace" }}>
              {formatCurrency(totalLiabilitiesEquity)}
            </span>
          </div>

          {/* Balance Check */}
          {Math.abs(totalAssets - totalLiabilitiesEquity) > 0.01 ? (
            <div style={{ marginTop: "20px", padding: "15px", background: "linear-gradient(90deg, #fef9c3, #fde68a)", border: "1px solid #facc15", borderRadius: "8px", color: "#854d0e", fontWeight: "600" }}>
              ⚠️ Balance Sheet is not balanced!
              <br />Difference: {formatCurrency(Math.abs(totalAssets - totalLiabilitiesEquity))}
            </div>
          ) : (
            <div style={{ marginTop: "20px", padding: "15px", background: "linear-gradient(90deg, #bbf7d0, #99f6e4)", border: "1px solid #10b981", borderRadius: "8px", color: "#065f46", fontWeight: "600" }}>
              ✅ Balance Sheet is balanced!
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default BalanceSheet;
