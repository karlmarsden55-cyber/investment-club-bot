const { config } = require('../config/env');
const { fetchJson } = require('../utils/http');

async function createResponse(input, maxOutputTokens = 1000) {
  if (!config.openaiApiKey) throw new Error('OPENAI_API_KEY is missing.');
  const response = await fetchJson('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.openaiApiKey}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ model: config.openaiModel, input, max_output_tokens: maxOutputTokens })
  });
  return extractText(response);
}

function extractText(response) {
  if (response.output_text) return response.output_text.trim();
  if (!Array.isArray(response.output)) return '';
  return response.output.flatMap(item => item.content || [])
    .filter(content => content.type === 'output_text')
    .map(content => content.text)
    .join('\n')
    .trim();
}

module.exports = { createResponse };
