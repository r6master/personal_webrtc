module.exports = {
    LOG_DIR: './logs',
    LOG_FILE_NAME: 'webrtc_server.log',
    LOG_MAX_SIZE: 50000000, // 50MB
    SERVER_PORT: 5500,
    SERVER_PORT_SSL: 5600,
    SSL_KEY:'server.key',
    SSL_CERT:'server.crt',
    RTC_MIN_CLIENT: 2,
    RTC_MAX_CLIENT: 4,
    RTC_MAX_ADDRESS_LENGTH: 8,
};