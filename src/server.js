const { createApp } = require('./app');

const port = Number(process.env.PORT) || 3000;
const { app, services } = createApp();
services.auth.createAdmin('admin@mattinnova.test', 'Admin12345');
app.listen(port, () => {
  console.log(`MIS E-COMMERCE (prototipo) escuchando en http://localhost:${port}`);
});
