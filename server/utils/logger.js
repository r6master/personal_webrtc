// WINSTON LOGGER 설정
const { addColors, createLogger, format, transports } = require('winston');
const { colorize, combine, timestamp, label, printf } = format;
const config = require('../../config/config');

const customLevels = { error: 0, debug: 1, info: 2 };
const customColors = { error: 'red', debug: 'yellow', info: 'blue' };
const customFormat = printf(
  ({ level, message, label, timestamp }) =>
    `${timestamp} ${level} ${label ? `[${label}]: ` : ''}${message}`
);

addColors(customColors);

module.exports = fileName =>
  createLogger({
    levels: customLevels,
    transports: [
      new transports.File({
        filename: `${config.LOG_DIR}/${config.LOG_FILE_NAME}`,
        maxsize: config.LOG_MAX_SIZE,
        format: combine(
          format(info => {
            info.level = info.level.toUpperCase();
            return info;
          })(),
          label({ label: fileName }),
          timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          customFormat
        ),
      }),
      new transports.Console({
        format: combine(
          format(info => {
            info.level = info.level.toUpperCase();
            return info;
          })(),
          colorize(),
          label({ label: fileName }),
          timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
          customFormat
        ),
      }),
    ],
  });
