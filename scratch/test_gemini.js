const { createGoogleGenerativeAI } = require('@ai-sdk/google');
const { generateText } = require('ai');
const fs = require('fs');

const envFile = fs.readFileSync('.env.local', 'utf8');
const match = envFile.match(/GOOGLE_GENERATIVE_AI_API_KEY=(.*)/);
const apiKey = match ? match[1].trim() : null;

async function main() {
  console.log("API Key exists:", !!apiKey);
  if (!apiKey) return;
  
  const google = createGoogleGenerativeAI({
    apiKey: apiKey
  });

  try {
    const { text } = await generateText({
      model: google('gemini-2.5-flash'),
      prompt: 'Hello, reply with "Success!" if you can read this.',
    });
    console.log("Response:", text);
  } catch (error) {
    console.error("Error calling model:", error);
  }
}

main();
