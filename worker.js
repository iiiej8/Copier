
const RULES = {
  instagram: /^[a-z0-9._]{1,30}$/,
  tiktok: /^[a-z0-9._]{2,24}$/,
  discord: /^[a-z0-9_.]{2,32}$/
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "no-store"
    }
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type"
        }
      });
    }

    if (url.pathname === "/api/check") {
      if (request.method !== "POST") {
        return json({status:"UNKNOWN", reason:"POST required"},405);
      }

      try {
        const body = await request.json();
        const platform = String(body.platform || "").toLowerCase();
        const username = String(body.username || "").trim().toLowerCase();

        if (!RULES[platform] || !RULES[platform].test(username)) {
          return json({status:"INVALID", reason:"Invalid username"});
        }

        if (
          username.startsWith(".") ||
          username.endsWith(".") ||
          username.includes("..")
        ) {
          return json({status:"INVALID",reason:"Invalid username format"});
        }

        if (platform === "discord") {
          return json({
            status:"UNKNOWN",
            reason:"Discord has no public username availability endpoint"
          });
        }

        const profile = platform === "instagram"
          ? `https://www.instagram.com/${encodeURIComponent(username)}/`
          : `https://www.tiktok.com/@${encodeURIComponent(username)}`;

        const response = await fetch(profile,{
          headers:{
            "User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36",
            "Accept":"text/html"
          },
          redirect:"follow"
        });

        if (!response.ok) {
          return json({
            status:"UNKNOWN",
            reason:"Platform blocked the request or returned an inconclusive response"
          });
        }

        const html = await response.text();
        const lower = html.toLowerCase();

        const canonical = html.match(
          /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)/i
        )?.[1] || "";

        const profileFound =
          canonical.toLowerCase().includes(username) &&
          (lower.includes("profilepage") ||
           lower.includes("og:title") ||
           lower.includes("og:url"));

        if (profileFound) {
          return json({
            status:"TAKEN",
            reason:"Public profile appears to exist"
          });
        }

        return json({
          status:"UNKNOWN",
          reason:"Could not confirm whether this username is available"
        });

      } catch(error) {
        return json({
          status:"UNKNOWN",
          reason:"Check failed"
        },500);
      }
    }

    return env.ASSETS.fetch(request);
  }
};
