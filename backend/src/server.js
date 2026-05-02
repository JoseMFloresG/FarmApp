const app = require('./app');
const { PORT, PUBLIC_API_URL } = require('./config');

app.listen(PORT, () => {
  console.log(`Server running on ${PUBLIC_API_URL}`);
});
