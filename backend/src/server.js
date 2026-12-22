require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const { errorHandler } = require('./middleware');

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(morgan('tiny'));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, max: 300 }));

app.get('/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/screening', require('./routes/screening'));
app.use('/api/children', require('./routes/children'));

app.use(errorHandler);

const port = process.env.PORT || 5000;
app.listen(port, () => console.log(`Autism Connect API running on port ${port}`));
