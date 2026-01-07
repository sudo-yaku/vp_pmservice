var express = require('express');
var router = express.Router();
var DeviceTestController=require('../controller/DeviceTestController');

const controller = { ...DeviceTestController }

router.post('/createDeviceTestRequest', function(req, res, next) {
    controller.createDeviceTestRequest(req, res, next);
});

router.get('/deviceTestDetails/:projectnum',function(req,res,next){
    controller.deviceTestDetails(req,res,next);
});
router.get('/deviceTestHistory',function(req,res,next){
    controller.deviceTestHistory(req,res,next);
});
router.get('/deviceConfigView/:requestId',function(req,res,next){
    controller.deviceConfigView(req,res,next);
});

router.get('/getvduStepStatus',function(req,res,next){
    controller.getvduStepStatus(req,res,next);
});
router.post('/vduValidationReplacement',function(req,res,next){
    controller.vduValidationReplacement(req,res,next);
});



module.exports = router;