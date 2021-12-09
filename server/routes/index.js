var express = require('express');
var router = express.Router();
const file = require('../utils/file')
var path = require('path');

/* GET home page. */
router.get('/', (req, res, next) => {
  res.sendFile(path.join(__dirname + '../../../client/views/index.html'))
});

router.get('/connect', (req, res, next) => {
  res.send('connect path')
});

module.exports = router;
