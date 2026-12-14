// Função serverless da Vercel que expõe a API Express do backend.
// O código TypeScript do backend é compilado para backend/dist durante o build
// (veja "buildCommand" em vercel.json).
const app = require('../backend/dist/src/app').default;

module.exports = app;
