const express = require('express');
const router = express.Router();
const geminiService = require('../services/geminiService');
const apiService = require('../services/apiService');

router.post('/', async (req, res) => {
  const query = (req.body.query || '').trim();
  if (!query) {
    return res.status(400).json({ error: 'Empty search query' });
  }

  // Set headers for Server-Sent Events (SSE)
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders(); // Establish connection

  const writeStream = (event, data) => {
    res.write(`data: ${JSON.stringify({ event, ...data })}\n\n`);
  };

  try {
    // Check for multi-tenant global aggregate queries first
    const globalResult = geminiService.checkGlobalQueries(query);
    if (globalResult) {
      writeStream('routing', {
        reasoning: globalResult.reasoning,
        endpoints: globalResult.endpoints,
        needs_tenant_id: false,
        needs_date_range: false
      });
      
      writeStream('fetching', { endpoints: globalResult.endpoints });
      const apiData = globalResult.api_data;
      
      writeStream('api_data', { data: apiData });
      
      // Step 3: Response Synthesis
      const dataBlock = JSON.stringify(apiData, null, 2);
      const prompt = `You are an intelligent senior analytics assistant for the Grow-Matic admin dashboard.
You receive raw pre-processed multi-tenant global analytics data and a manager's question. Produce a clear, concise, executive-level response.

Formatting rules:
- Present numeric statistics in Markdown Tables if there are multiple comparison items (e.g. lists of app versions, tenant configurations, or user leaderboards), which makes metrics much easier to read.
- Use plain text with light markdown (bold for key figures, bullet lists for multiple items).
- Lead with the most important insight or direct answer.
- Include specific numbers and percentages where available.
- Highlight risks or anomalies a manager should act on.
- End with one actionable recommendation if appropriate.
- Keep the response under 400 words unless the data genuinely warrants more.
- Do NOT repeat raw JSON or mention technical implementation details (like endpoints, methods, or database queries).

Manager's question: "${query}"
Routing context: ${globalResult.reasoning}

Raw API data:
\`\`\`json
${dataBlock}
\`\`\`

Provide a clear, executive-level answer and also deduce meaningful insights from this data.`;

      // Stream LLM response
      await geminiService.callGemini(async (ai) => {
        const responseStream = await ai.models.generateContentStream({
          model: geminiService.GEMINI_MODEL,
          contents: prompt
        });

        for await (const chunk of responseStream) {
          if (chunk.text) {
            writeStream('content', { chunk: chunk.text });
          }
        }
      });

      writeStream('done', {});
      res.write('data: [DONE]\n\n');
      return res.end();
    }

    // --- Step 1: Intent Mapping ---
    writeStream('routing', { reasoning: '🔍 Analyzing user query and routing intent...' });
    const intent = await geminiService.mapIntentWithGemini(query);
    
    // Resolve options parsed dynamically by Gemini
    const targetTenantId = intent.tenantId || '370';
    const targetDays = intent.dateRangeDays || 30;
    const targetPageSize = intent.pageSize || 50;
    const endpoints = intent.endpoints || [];

    writeStream('routing', {
      reasoning: intent.reasoning,
      endpoints: endpoints,
      needs_tenant_id: true,
      needs_date_range: true
    });

    if (endpoints.length === 0) {
      writeStream('error', { message: 'Could not match query to system metrics. Try asking about battery, GPS quality, app versions, user leaderboard, or tenant lists.' });
      res.write('data: [DONE]\n\n');
      return res.end();
    }

    // --- Step 2: Data Fetching ---
    writeStream('fetching', { endpoints });
    const apiData = await apiService.fetchApiData(endpoints, targetTenantId, targetDays, targetPageSize, false, query);
    
    writeStream('api_data', { data: apiData });

    // --- Step 3: Response Synthesis ---
    const dataBlock = JSON.stringify(apiData, null, 2);
    const prompt = `You are an intelligent senior analytics assistant for the Grow-Matic admin dashboard.
You receive raw API data (which has been pre-processed to include engineered features like daily averages and rates where applicable) and a manager's question. Produce a clear, concise, executive-level response.

Handling Timeframes and Pre-computed Metrics:
- Look for pre-computed fields inside the raw API data (e.g. \`estimatedDailyAverageOnDutyHours\`, \`estimatedSessionsPerDay\`, \`estimatedUniqueUsersPerDay\`, \`averageSessionsPerUser\`).
- If the manager asks for metrics over specific timeframes (such as "yesterday" or "daily averages") and the raw data contains weekly or monthly totals, use the pre-computed daily average metrics to answer the question directly. Do NOT refuse to answer, complain about missing API endpoints, or state that database/API modifications are needed.
- Briefly and professionally mention the calculation or proxy used (e.g., "Using weekly totals to estimate yesterday's daily average...") and state the result clearly.

Formatting rules:
- Present numeric statistics in Markdown Tables if there are multiple comparison items (e.g. lists of app versions, tenant configurations, or user leaderboards), which makes metrics much easier to read.
- Use plain text with light markdown (bold for key figures, bullet lists for multiple items).
- Lead with the most important insight or direct answer.
- Include specific numbers and percentages where available.
- Highlight risks or anomalies a manager should act on.
- End with one actionable recommendation if appropriate.
- Keep the response under 400 words unless the data genuinely warrants more.
- Do NOT repeat raw JSON or mention technical implementation details (like endpoints, methods, or database queries).
- If an endpoint returned cached data, summarize it normally without mentioning the word "mock" or "cached fallback" in the final summary.

Manager's question: "${query}"
Routing context: ${intent.reasoning}

Raw API data:
\`\`\`json
${dataBlock}
\`\`\`

Provide a clear, executive-level answer and also deduce meaningful insights from this data.`;

    // Stream LLM response
    await geminiService.callGemini(async (ai) => {
      const responseStream = await ai.models.generateContentStream({
        model: geminiService.GEMINI_MODEL,
        contents: prompt
      });

      for await (const chunk of responseStream) {
        if (chunk.text) {
          writeStream('content', { chunk: chunk.text });
        }
      }
    });

    writeStream('done', {});
    res.write('data: [DONE]\n\n');
    res.end();

  } catch (e) {
    console.error('Error during chat handler execution:', e);
    writeStream('error', { message: `Execution failed: ${e.message}` });
    res.write('data: [DONE]\n\n');
    res.end();
  }
});

module.exports = router;
