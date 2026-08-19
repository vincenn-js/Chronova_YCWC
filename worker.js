const ALLOWED_ORIGIN = "*";

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(),
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    // ================================================================
    // CORS
    // ================================================================

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: corsHeaders(),
      });
    }

    // ================================================================
    // HEALTH CHECK
    // GET /
    // ================================================================

    if (request.method === "GET" && url.pathname === "/") {
      return jsonResponse({
        success: true,
        service: "Chronova AI Proxy",
        status: "online",
      });
    }

    // ================================================================
    // API ENDPOINT
    // POST /api/generate
    // ================================================================

    if (url.pathname === "/api/generate") {
      if (request.method !== "POST") {
        return jsonResponse(
          {
            success: false,
            error: "METHOD_NOT_ALLOWED",
            message: "Gunakan POST untuk /api/generate.",
          },
          405
        );
      }

      try {
        // ============================================================
        // GEMINI API KEY
        // ============================================================

        const apiKey = env.GEMINI_API_KEY;

        if (!apiKey) {
          return jsonResponse(
            {
              success: false,
              error: "GEMINI_API_KEY_NOT_CONFIGURED",
              message: "GEMINI_API_KEY belum tersedia di Cloudflare Secret.",
            },
            500
          );
        }

        // ============================================================
        // REQUEST DATA
        // ============================================================

        const requestData = await request.json();

        const model = requestData.model || "gemini-3.6-flash";

        const payload = requestData.payload || requestData;

        if (!payload || typeof payload !== "object") {
          return jsonResponse(
            {
              success: false,
              error: "INVALID_PAYLOAD",
              message: "Payload Gemini tidak valid.",
            },
            400
          );
        }

        // ============================================================
        // GEMINI ENDPOINT
        // ============================================================

        const endpoint =
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
            model
          )}:generateContent`;

        // ============================================================
        // REQUEST KE GEMINI
        // ============================================================

        const geminiResponse = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey,
          },
          body: JSON.stringify(payload),
        });

        // ============================================================
        // RESPONSE GEMINI
        // ============================================================

        const responseText = await geminiResponse.text();

        let responseData;

        try {
          responseData = JSON.parse(responseText);
        } catch {
          responseData = {
            raw: responseText,
          };
        }

        // ============================================================
        // GEMINI ERROR
        // ============================================================

        if (!geminiResponse.ok) {
          return jsonResponse(
            {
              success: false,
              error: "GEMINI_API_ERROR",
              status: geminiResponse.status,
              model: model,
              details: responseData,
            },
            geminiResponse.status
          );
        }

        // ============================================================
        // SUCCESS
        // ============================================================

        return jsonResponse(responseData, 200);

      } catch (error) {
        return jsonResponse(
          {
            success: false,
            error: "WORKER_INTERNAL_ERROR",
            message: error?.message || "Unknown error",
          },
          500
        );
      }
    }

    // ================================================================
    // UNKNOWN ENDPOINT
    // ================================================================

    return jsonResponse(
      {
        success: false,
        error: "NOT_FOUND",
        message: "Endpoint tidak ditemukan.",
        availableEndpoints: {
          healthCheck: "GET /",
          generate: "POST /api/generate",
        },
      },
      404
    );
  },
};