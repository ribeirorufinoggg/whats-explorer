// src/server.js
const express = require('express');
const { getStatus, getQRDataURL, listGroups, exportGroupCsv } = require('./whatsapp');

const app = express();
app.use(express.json());
app.use(express.static('public'));

app.get('/api/status', (req, res) => {
  res.json(getStatus());
});

app.get('/api/qr', async (req, res) => {
  const dataUrl = await getQRDataURL();
  if (!dataUrl) return res.status(204).end();
  res.json({ dataUrl });
});

app.get('/api/groups', async (req, res) => {
  if (!getStatus().ready) return res.status(503).json({ error: 'WhatsApp não autenticado' });
  const groups = await listGroups();
  res.json(groups);
});

app.get('/api/groups/:id/export', async (req, res) => {
  if (!getStatus().ready) return res.status(503).json({ error: 'WhatsApp não autenticado' });

  try {
    const { filename, csv } = await exportGroupCsv(req.params.id);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || 'Falha ao exportar CSV' });
  }
});

const PORT = process.env.PORT || 7351;
app.listen(PORT, () => {
  console.log(`➡️  Abra http://localhost:${PORT}`);
});
