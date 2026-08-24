const { successResponse } = require('../utils/response');
const productService = require('../services/productService');

async function createProduct(req, res, next) {
  try {
    const product = await productService.createProduct(req.body);
    res.status(201).json(successResponse(product));
  } catch (error) {
    next(error);
  }
}

async function listProducts(req, res, next) {
  try {
    const products = await productService.listProducts(req.query);
    res.json(successResponse(products));
  } catch (error) {
    next(error);
  }
}

async function getProductById(req, res, next) {
  try {
    const product = await productService.getProductById(req.params.id);
    res.json(successResponse(product));
  } catch (error) {
    next(error);
  }
}

async function updateProductStock(req, res, next) {
  try {
    const product = await productService.updateStock(req.params.id, req.body);
    res.json(successResponse(product));
  } catch (error) {
    next(error);
  }
}

async function createOrder(req, res, next) {
  try {
    const product = await productService.createOrder(req.params.id, req.body);
    res.status(201).json(successResponse(product));
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createProduct,
  listProducts,
  getProductById,
  updateProductStock,
  createOrder,
};
