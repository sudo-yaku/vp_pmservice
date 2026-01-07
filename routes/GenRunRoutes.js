const express = require('express');
const routing = express.Router();

const controller = require('../controller/GenRun');

routing.get('/getMarkets', function (req, res, next) {
    controller.getMarkets(req, res, next);
})
routing.get('/getSubMarkets', function (req, res, next) {
    controller.getSubMarkets(req, res, next);
})
routing.get('/getSwitches', function (req, res, next){
    controller.getSwitches(req, res, next);
})
routing.get('/getDevices', function (req, res, next){
    controller.getDevices(req, res, next);
})
routing.get('/genRunResult', function (req, res, next){
    controller.getResult(req, res, next);
})
routing.get('/getGenFuelData', function(req, res, next){
    controller.getGenFuelData(req, res, next);
})
module.exports = routing;