var winston = require('winston');                                                                                                          
var expressWinston = require('express-winston');                                                                                           

winston.transports.DailyRotateFile = require('winston-daily-rotate-file');
const fileName = "VP_PMService.log";
// Logger initialized
module.exports = new (winston.Logger)({
    transports: [
      new (winston.transports.Console)(),
      new (winston.transports.DailyRotateFile)({
                filename: config.log.filePath+fileName,
                level : config.log.level,
                datePattern: '.yyyy-MM-dd', //Daily
                maxsize : 104857600 //100 MB   
            }
          )
    ]
  });