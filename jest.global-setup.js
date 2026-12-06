// Fija la zona horaria de las pruebas en el proceso principal, antes de que Jest cree sus
// procesos: así dan lo mismo en cualquier computador (en GitHub Actions la zona es UTC).
module.exports = () => {
  process.env.TZ = 'America/Bogota';
};
