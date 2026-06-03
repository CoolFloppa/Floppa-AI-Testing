fetch('http://localhost:3000/api/chat', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ messages: [{ role: 'user', content: 'hello' }], connectedApps: [] })
}).then(async r => {
  console.log(r.status);
  console.log(await r.text());
}).catch(e => {
  console.log("FETCH ERROR:", e);
});
