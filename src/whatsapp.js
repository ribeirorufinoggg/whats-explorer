// src/whatsapp.js
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode');

const client = new Client({
  authStrategy: new LocalAuth({ clientId: 'exporter' }), // salva sessão localmente
  puppeteer: {
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  }
});

let lastQR = null;
let ready = false;

client.on('qr', (qr) => {
  lastQR = qr;
  ready = false;
});

client.on('authenticated', () => {
  // sessão reconhecida (antes do ready)
});

client.on('ready', () => {
  ready = true;
  lastQR = null;
  console.log('WhatsApp conectado.');
});

client.on('disconnected', () => {
  ready = false;
});

client.initialize();

async function getQRDataURL() {
  if (!lastQR) return null;
  return await qrcode.toDataURL(lastQR);
}

async function listGroups() {
  const chats = await client.getChats();
  const groups = chats.filter((c) => c.isGroup);
  return groups.map((g) => ({
    id: g.id._serialized,
    name: g.name || '(Sem nome)'
  }));
}

function sanitizeFilename(name) {
  return (name || 'grupo')
    .replace(/[^\w\d\-_. ]+/g, '')
    .trim() || 'grupo';
}

function escapeCSV(v) {
  const s = String(v ?? '');
  const needsQuotes = /[",\n]/.test(s);
  const escaped = s.replace(/"/g, '""');
  return needsQuotes ? `"${escaped}"` : escaped;
}

async function exportGroupCsv(groupId) {
  const chat = await client.getChatById(groupId);
  if (!chat.isGroup) throw new Error('O chat informado não é um grupo.');
  // GroupChat: possui a propriedade `participants`
  const group = chat; // runtime é GroupChat
  const participants = group.participants || [];

  const rows = await Promise.all(
    participants.map(async (p) => {
      const contact = await client.getContactById(p.id._serialized);
      const formatted = await contact.getFormattedNumber().catch(() => contact.id.user);
      const displayName = contact.name || contact.pushname || contact.shortName || '';
      return {
        nome: displayName,
        telefone: formatted,
        wa_id: contact.id._serialized,
        admin: (p.isAdmin || p.isSuperAdmin) ? 'sim' : 'não'
      };
    })
  );

  // monta CSV em memória
  const header = ['nome', 'telefone', 'wa_id', 'admin'];
  const csvLines = [
    header.join(','),
    ...rows.map(r => [r.nome, r.telefone, r.wa_id, r.admin].map(escapeCSV).join(','))
  ];

  return {
    filename: `${sanitizeFilename(chat.name)}.csv`,
    csv: csvLines.join('\n')
  };
}

module.exports = {
  client,
  getStatus: () => ({ ready }),
  getQRDataURL,
  listGroups,
  exportGroupCsv
};
