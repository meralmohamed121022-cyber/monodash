<!-- Drop this snippet right before </body> in monosystem / kaph (index.html) -->
<script>
(function () {
  const SUPABASE_URL = "https://uzydzvfcrlqmtondugte.supabase.co";
  const SUPABASE_ANON_KEY = "YOUR_SUPABASE_ANON_KEY"; // Copy from Offers Dash.html or Supabase Settings -> API

  if (!SUPABASE_ANON_KEY || SUPABASE_ANON_KEY === "YOUR_SUPABASE_ANON_KEY") return;

  // Read saved pharmacy code automatically from localStorage (no login prompt needed!)
  function detectPharmacyCode() {
    const keys = ["pharmacy_number", "pharmacy_code", "pharmacyCode", "branch_code", "branchCode"];
    for (const k of keys) {
      const v = localStorage.getItem(k);
      if (v && v.trim()) return String(v).trim().slice(0, 40);
    }
    const m = document.cookie.match(/(?:^|;\s*)mono_pharmacy_number=([^;]+)/);
    return m ? decodeURIComponent(m[1]).trim().slice(0, 40) : "";
  }

  let sid = sessionStorage.getItem("md_sid");
  if (!sid) {
    sid = "s_" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    sessionStorage.setItem("md_sid", sid);
  }

  const device = /Mobi|Android|iPhone/i.test(navigator.userAgent)
    ? "mobile"
    : (/iPad|Tablet/i.test(navigator.userAgent) ? "tablet" : "desktop");

  async function logVisit() {
    try {
      await fetch(`${SUPABASE_URL}/rest/v1/site_visits`, {
        method: "POST",
        headers: {
          "apikey": SUPABASE_ANON_KEY,
          "Authorization": `Bearer ${SUPABASE_ANON_KEY}`,
          "Content-Type": "application/json",
          "Prefer": "return=minimal"
        },
        body: JSON.stringify({
          session_id: sid,
          pharmacy_code: detectPharmacyCode(),
          host: location.hostname,
          page_path: location.pathname || "/",
          device_type: device
        })
      });
    } catch (_) {}
  }

  logVisit();
  setInterval(logVisit, 60000); // Heartbeat every 60s so Online Now stays live
})();
</script>
