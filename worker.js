// Cloudflare Worker for LIVE Auto-Updating MonoAnalytics API
// Automatically discovers EVERY new subdomain under monopharma.online!
// Required Worker Secrets: CF_API_TOKEN (Account Analytics Read)
// Env Vars: CF_ACCOUNT_ID = "db39eaa51d1b0d49693c4aa3b3e11cce", CF_SITE_TAG = "7f01bb833e074afd9fc951237e5a9447"

export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });

    const now = new Date();
    const KSA_OFFSET_MS = 3 * 3600000;
    const nowKSA = new Date(now.getTime() + KSA_OFFSET_MS);
    const ksaMidnightUTC = Date.UTC(nowKSA.getUTCFullYear(), nowKSA.getUTCMonth(), nowKSA.getUTCDate()) - KSA_OFFSET_MS;
    const ksaDate = `${nowKSA.getUTCFullYear()}-${String(nowKSA.getUTCMonth() + 1).padStart(2, "0")}-${String(nowKSA.getUTCDate()).padStart(2, "0")}`;

    const d30 = new Date(now.getTime() - 30 * 86400000).toISOString();
    const d7  = new Date(now.getTime() -  7 * 86400000).toISOString();
    const d1  = new Date(ksaMidnightUTC).toISOString(); // Exact Saudi Arabia midnight (00:00 UTC+3)

    const query = `
      query ($accountTag: string!, $siteTag: string!, $d1: Time!, $d7: Time!, $d30: Time!, $now: Time!) {
        viewer {
          accounts(filter: { accountTag: $accountTag }) {
            hosts24h: rumPageloadEventsAdaptiveGroups(filter: { siteTag: $siteTag, datetime_geq: $d1, datetime_leq: $now }, orderBy: [count_DESC], limit: 50) { count sum { visits } dimensions { requestHost } }
            hosts7d: rumPageloadEventsAdaptiveGroups(filter: { siteTag: $siteTag, datetime_geq: $d7, datetime_leq: $now }, orderBy: [count_DESC], limit: 50) { count sum { visits } dimensions { requestHost } }
            hosts30d: rumPageloadEventsAdaptiveGroups(filter: { siteTag: $siteTag, datetime_geq: $d30, datetime_leq: $now }, orderBy: [count_DESC], limit: 50) { count sum { visits } dimensions { requestHost } }
            dailyByHost: rumPageloadEventsAdaptiveGroups(filter: { siteTag: $siteTag, datetime_geq: $d30, datetime_leq: $now }, orderBy: [date_ASC], limit: 500) { count sum { visits } dimensions { date requestHost } }
            pathsByHost: rumPageloadEventsAdaptiveGroups(filter: { siteTag: $siteTag, datetime_geq: $d30, datetime_leq: $now }, orderBy: [count_DESC], limit: 100) { count sum { visits } dimensions { requestHost requestPath } }
            countriesByHost: rumPageloadEventsAdaptiveGroups(filter: { siteTag: $siteTag, datetime_geq: $d30, datetime_leq: $now }, orderBy: [count_DESC], limit: 80) { count sum { visits } dimensions { requestHost countryName } }
            devicesByHost: rumPageloadEventsAdaptiveGroups(filter: { siteTag: $siteTag, datetime_geq: $d30, datetime_leq: $now }, orderBy: [count_DESC], limit: 80) { count sum { visits } dimensions { requestHost deviceType } }
          }
        }
      }
    `;

    const res = await fetch("https://api.cloudflare.com/client/v4/graphql", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${env.CF_API_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query,
        variables: {
          accountTag: env.CF_ACCOUNT_ID || "db39eaa51d1b0d49693c4aa3b3e11cce",
          siteTag: env.CF_SITE_TAG || "7f01bb833e074afd9fc951237e5a9447",
          d1, d7, d30, now: now.toISOString(),
        },
      }),
    });

    const json = await res.json();
    const acct = json?.data?.viewer?.accounts?.[0];
    if (!acct) return new Response(JSON.stringify({ error: json.errors || "No data" }), { status: 502, headers: { ...cors, "Content-Type": "application/json" } });

    return new Response(JSON.stringify({ ...acct, ksaDate }), {
      headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=45" },
    });
  },
};
