var express = require('express');
var router = express.Router();
const file = require('../server_logic/file')
var path = require('path');

/* GET home page. */
router.get('/', (req, res, next) => {
  res.sendFile(path.join(__dirname + '/../views/webRTC.html'))
});

module.exports = router;
