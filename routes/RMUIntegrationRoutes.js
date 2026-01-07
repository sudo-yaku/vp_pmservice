const express = require('express');
const router = express.Router();
const RMUIntegrationController=require('../controller/RMUIntegrationController');

const controller = { ...RMUIntegrationController }

router.post('/hpovRegistration', function(req, res, next){
    controller.createHPOVRegistration(req, res);
});

module.exports = router;
