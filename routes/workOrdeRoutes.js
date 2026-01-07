var express = require('express');
var router = express.Router();
var WorkOrderAuthController = require('../controller/WorkOrderAuthController');

const controller = { ...WorkOrderAuthController }

router.get('/getWoDetails', function (req, res, next) {
    controller.getWoDetails(req, res, next);
});

router.get('/getWoTypes', function (req, res, next) {
    controller.getWoTypes(req, res, next);
});
router.get('/getWoScope', function (req, res, next) {
    controller.getWoScope(req, res, next);
});
router.get('/vendor/:vendorId/vendorDetails', function (req, res, next) {
    controller.getVendorWOForUser(req, res, next);
});
router.get('/getRMADetails/:vendorId', function (req, res, next) {
    controller.getRMADetailsForVendorId(req, res, next);
});
router.get('/getRMAInformation', function (req, res, next) {
    controller.getRMAInformation(req, res, next);
});
router.put('/updateQuoteStatus', function(req, res, next){
    controller.updateQuoteStatus(req, res, next);
});
router.put('/updateVendorWorkOrder', function(req, res, next){
    controller.updateVendorWorkOrder(req, res, next);
});
router.get('/workOrderDefaultDetails', function (req, res, next) {
    controller.getWorkOrderDefaults(req, res, next);
});
router.put('/bulkUpdatePendingAck', function(req, res, next){
    controller.bulkUpdatePendingAck(req, res, next);
});
router.get('/bulkUpdatePendingAckFromRedis', function(req, res, next){
    controller.bulkUpdatePendingAckFromRedis(req, res, next);
});
module.exports = router;