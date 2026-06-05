import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  clientOrigins: (process.env.CLIENT_ORIGIN ?? "http://localhost:3000,http://127.0.0.1:3000").split(",").map((origin) => origin.trim()),
  mongoUri: process.env.MONGODB_URI,
  redisUrl: process.env.REDIS_URL,
  llmApiUrl: process.env.LLM_API_URL,
  llmApiKey: process.env.LLM_API_KEY,
  llmModel: process.env.LLM_MODEL ?? "gpt-4o-mini"
};

export const GENERATION_QUEUE = "vedaai:generation";
