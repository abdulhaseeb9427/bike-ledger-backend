const isDevelopment = process.env.NODE_ENV !== 'production';

const logger = {
  error: (message, error) => {
    if (isDevelopment) {
      console.error(message, error);
    }
  },
  info: (message, data) => {
    if (isDevelopment) {
      console.log(message, data);
    }
  },
  warn: (message, data) => {
    if (isDevelopment) {
      console.warn(message, data);
    }
  },
};

export default logger;

