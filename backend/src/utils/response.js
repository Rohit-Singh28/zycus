function successResponse(data, meta = {}) {
  return {
    success: true,
    data,
    meta,
  };
}

function errorResponse(code, message, details = {}) {
  return {
    success: false,
    error: {
      code,
      message,
      details,
    },
  };
}

module.exports = { successResponse, errorResponse };
