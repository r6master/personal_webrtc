const path = require('path');
const fs = require('fs');
    
exports.privateKey = fs.readFileSync(path.join(__dirname, '/../../../../SSL/localhost.key')).toString();
exports.certificate = fs.readFileSync(path.join(__dirname, '/../../../../SSL/localhost.crt')).toString();
