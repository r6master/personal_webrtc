const path = require('path');
const fs = require('fs');
const config = require('../../config/config');
    
exports.privateKey = fs.readFileSync(path.join(__dirname, `/../../SSL/${config.SSL_KEY}`)).toString();
exports.certificate = fs.readFileSync(path.join(__dirname, `/../../SSL/${config.SSL_CERT}`)).toString();
