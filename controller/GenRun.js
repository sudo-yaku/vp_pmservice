const AppError = require("../model/Error");
var _ = require('lodash');
var queryFactory = require('../dao/ProcedureQueryFactory');

const getMarkets = async function (req, res, next){
    let output = {};
    let errArray = new Array();

    try {        
        let url = `${config.genRunUrl}/getMarket`;
        let args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };
        logger.info("## GEN RUN ## => Getting markets for gen run " + url);

       await restClient.get(url, args, function (data, response) {
            if (data && data.data) {
                logger.info(`## GEN RUN ## => Successfully Received Markets ${data.count}`);
                return res.status(200).json(data);
            }  else {
                logger.info("## GEN RUN ## => Something went wrong while fetching markets from API "+ data);
                let err1 = new AppError(500, "Internal server error", "Something went wrong while fetching the markets");
                errArray.push(err1);
                output.errors = errArray;
                res.status(404).json(output);
            }
        }, function (err) {
            logger.info("## GEN RUN ## => Error occurred while fetching the market data" + err);
            let err1 = new AppError(500, "Internal server error", "Internal server error occured while fetching market data");
            errArray.push(err1);
            output.errors = errArray;
            res.status(500).json(output);
        });
        
    } catch (error) {
        logger.info("## GEN RUN ## => Error fetching markets: " + error);
        let err1 = new AppError(500, "Internal server error", "Could not retrieve markets, please try again");
        errArray.push(err1);
        output.errors = errArray;
        res.status(500).json(output);
    }
}
const getSubMarkets = async function (req, res, next){
    
    let output = {};
    let errArray = new Array();
    try {
        let { market } = req.query

        if (_.isEmpty(market) || market == 'undefined' || market == null) {
            let err = new AppError("400", "Bad Request", "Market is required");
            errArray.push(err);
            output.errors = errArray;
            return res.status(400).json(output);
        }

        let url = `${config.genRunUrl}/getSubMarketByMarket?market=${encodeURIComponent(market)}`;
        let args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };
        logger.info("## GEN RUN ## Getting submarkets for gen run " + url);

       await restClient.get(url, args, function (data, response) {
            if (data && data.data) {
                logger.info(`## GEN RUN ## => Successfully Received ${data.count} Sub Markets for market ${market}`);
                return res.status(200).json(data);
            }  else {
                logger.info("## GEN RUN ## => Something went wrong while fetching sub markets from API "+ data);
                let err1 = new AppError(500, "Internal server error", "Something went wrong while fetching submarkets");
                errArray.push(err1);
                output.errors = errArray;
                res.status(404).json(output);
            }
        }, function (err) {
            logger.info("## GEN RUN ## => Error occurred while fetching submarket data" + err);
            let err1 = new AppError(500, "Internal server error", "Internal server error occured while fetching submarket data");
            errArray.push(err1);
            output.errors = errArray;
            res.status(500).json(output);
        });
        
    } catch (error) {
        logger.info("## GEN RUN ## => Error fetching submarkets: " + error);
        let err1 = new AppError(500, "Internal server error", "Could not retrieve submarkets, please try again");
        errArray.push(err1);
        output.errors = errArray;
        res.status(500).json(output);
    }
}
const getSwitches = async function (req, res, next){
    
    let output = {};
    let errArray = new Array();
    try {
        let { market, submarket } = req.query

        if (_.isEmpty(market) || market == 'undefined' || market == null) {
            let err = new AppError("400", "Bad Request", "Market is required");
            errArray.push(err);
            output.errors = errArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == null) {
            let err = new AppError("400", "Bad Request", "Sub Market is required");
            errArray.push(err);
            output.errors = errArray;
            return res.status(400).json(output);
        }
        let url = `${config.genRunUrl}/getSwitch?market=${encodeURIComponent(market)}&submarket=${encodeURIComponent(submarket)}`;
        let args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };
        logger.info("## GEN RUN ## Getting switches for gen run " + url);

       await restClient.get(url, args, function (data, response) {
            if (data && data.data) {
                logger.info(`## GEN RUN ## => Successfully Received ${data.count} Switches for market ${market} and submarket ${submarket}`);
                return res.status(200).json(data);
            }  else {
                logger.info("## GEN RUN ## => Something went wrong while fetching switches from API "+ data);
                let err1 = new AppError(500, "Internal server error", "Something went wrong while fetching switches");
                errArray.push(err1);
                output.errors = errArray;
                res.status(404).json(output);
            }
        }, function (err) {
            logger.info("## GEN RUN ## => Error occurred while fetching switches" + err);
            let err1 = new AppError(500, "Internal server error", "Internal server error occured while fetching switches");
            errArray.push(err1);
            output.errors = errArray;
            res.status(500).json(output);
        });
        
    } catch (error) {
        logger.info("## GEN RUN ## => Error fetching switches: " + error);
        let err1 = new AppError(500, "Internal server error", "Could not retrieve switches, please try again");
        errArray.push(err1);
        output.errors = errArray;
        res.status(500).json(output);
    }
}
const getDevices = async function (req, res, next){
    
    let output = {};
    let errArray = new Array();
    try {
        let { market, submarket, switchName } = req.query

        if (_.isEmpty(market) || market == 'undefined' || market == null) {
            let err = new AppError("400", "Bad Request", "Market is required");
            errArray.push(err);
            output.errors = errArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(submarket) || submarket == 'undefined' || submarket == null) {
            let err = new AppError("400", "Bad Request", "Sub Market is required");
            errArray.push(err);
            output.errors = errArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(switchName) || switchName == 'undefined' || switchName == null) {
            let err = new AppError("400", "Bad Request", "Switch name is required");
            errArray.push(err);
            output.errors = errArray;
            return res.status(400).json(output);
        }
        let url = `${config.genRunUrl}/getDevice?market=${encodeURIComponent(market)}&submarket=${encodeURIComponent(submarket)}&switchName=${encodeURIComponent(switchName)}`;
        let args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };
        logger.info("## GEN RUN ## Getting Devices for gen run " + url);

       await restClient.get(url, args, function (data, response) {
            if (data && data.data) {
                logger.info(`## GEN RUN ## => Successfully Received ${data.count} Devices for market: ${market}, submarket: ${submarket}, switch: ${switchName}`);
                return res.status(200).json(data);
            }  else {
                logger.info("## GEN RUN ## => Something went wrong while fetching devices from API "+ data);
                let err1 = new AppError(500, "Internal server error", "Something went wrong while fetching devices");
                errArray.push(err1);
                output.errors = errArray;
                res.status(404).json(output);
            }
        }, function (err) {
            logger.info("## GEN RUN ## => Error occurred while fetching devices" + err);
            let err1 = new AppError(500, "Internal server error", "Internal server error occured while fetching devices");
            errArray.push(err1);
            output.errors = errArray;
            res.status(500).json(output);
        });
        
    } catch (error) {
        logger.info("## GEN RUN ## => Error fetching devices: " + error);
        let err1 = new AppError(500, "Internal server error", "Could not retrieve devices, please try again");
        errArray.push(err1);
        output.errors = errArray;
        res.status(500).json(output);
    }
}
const getResult = async function (req, res, next){
    
    let output = {};
    let errArray = new Array();
    try {
        let { deviceName, startDate, endDate } = req.query

        if (_.isEmpty(deviceName) || deviceName == 'undefined' || deviceName == null) {
            let err = new AppError("400", "Bad Request", "Device Name is required");
            errArray.push(err);
            output.errors = errArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(startDate) || startDate == 'undefined' || startDate == null) {
            let err = new AppError("400", "Bad Request", "Start date is required");
            errArray.push(err);
            output.errors = errArray;
            return res.status(400).json(output);
        }
        if (_.isEmpty(endDate) || endDate == 'undefined' || endDate == null) {
            let err = new AppError("400", "Bad Request", "End date is required");
            errArray.push(err);
            output.errors = errArray;
            return res.status(400).json(output);
        }
        let url = `${config.genRunUrl}/getRunReport?deviceName=${encodeURIComponent(deviceName)}&startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`;
        let args = {
            parameters: {},
            headers: {
                "Accept": "application/json",
                "Content-Type": "application/json"
            }
        };
        logger.info("## GEN RUN ## Getting Devices for gen run " + url);

       await restClient.get(url, args, function (data, response) {
            if (data && data.data) {
                logger.info(`## GEN RUN ## => Successfully Received ${data.count} Devices for deviceName: ${deviceName}, startDate: ${startDate}, endDate: ${endDate}`);
                return res.status(200).json(data);
            }  else {
                logger.info("## GEN RUN ## => Something went wrong while fetching devices from API "+ data);
                let err1 = new AppError(500, "Internal server error", "Something went wrong while fetching devices");
                errArray.push(err1);
                output.errors = errArray;
                res.status(404).json(output);
            }
        }, function (err) {
            logger.info("## GEN RUN ## => Error occurred while fetching devices" + err);
            let err1 = new AppError(500, "Internal server error", "Internal server error occured while fetching devices");
            errArray.push(err1);
            output.errors = errArray;
            res.status(500).json(output);
        });
        
    } catch (error) {
        logger.info("## GEN RUN ## => Error fetching devices: " + error);
        let err1 = new AppError(500, "Internal server error", "Could not retrieve devices, please try again");
        errArray.push(err1);
        output.errors = errArray;
        res.status(500).json(output);
    }
}
const getGenFuelData = async function (req, res, next) {
    logger.info(`## VP ## => Get Generator Fuel Data`)
    let subMarket = req.query.subMarket.toLowerCase()
    let market = req.query.market
    let resArray = []
    let output = {}
    if (_.isEmpty(subMarket) || subMarket.toLowerCase() == 'undefined' || subMarket.toLowerCase() == 'null') {
        let err = new AppError("400", "Bad Request", "Required field SubMarket cannot be null/undefined");
        resArray.push(err);
        output.errors = resArray;
        logger.info(`## VP ## => Error occured in Get  Generator Fuel Data. Error: Required field SubMarket cannot be null/undefined`)
        return res.status(400).json(output);
    }
    if (_.isEmpty(market) || market.toLowerCase() == 'undefined' || market.toLowerCase() == 'null') {
        let err = new AppError("400", "Bad Request", "Required field Market cannot be null/undefined");
        resArray.push(err);
        output.errors = resArray;
        logger.info(`## VP ## => Error occured in Get  Generator Fuel Data. Error: Required field Market cannot be null/undefined`)
        return res.status(400).json(output);
    }
    const query = queryFactory.fetchQuery('getGenFuelData') + "'" + subMarket.split(',').join("','") + "')) GROUP BY equip_unq_id, site_unid, site_name, site_status, switch, gen_status, gen_remaining_hours, market, sub_market, mdg_id, latitude_decimal, longitude_decimal, zip, address, emis_has_generator, fuze_gas_diesel_restr, diesel_restricted, gen_portable_compatible, gen_portable_plug, gen_portable_plug_type, gen_portable_plug_desc, gen_site_unid";
    let params = {
        market:market
    }
    new Promise((resolve, reject) => {
        oraUtil.execute(query, params, function (err, result) {
            if (err) {
                logger.info(`## VP ## => Error occured in Get  Generator Fuel Data. Error: ${err}`)
                let err = new AppError("400", "Error while getting  Generator Fuel Data", `Error while getting  Generator Fuel Data. Error:${err}`);
                resArray.push(err);
                output.errors = resArray
                reject(res.status(400).json(output));
            }
            else {
                logger.info(`## VP ## => Successfully received Generator Fuel Data`)
                resolve(res.status(200).json({ genFuelData: result }))
            }
        },{ maxRows: 30000 })
    }).catch((error) => {
        logger.info(`## VP ## => Error occured in Get Generator Fuel Data. Error: ${error}`)
        let errr = new AppError("500", "Internal server error", "Internal server Error while getting Generator Fuel Data");
        resArray.push(errr);
        output.errors = resArray;
    })


}
module.exports = { getMarkets, getSubMarkets, getSwitches, getDevices, getResult, getGenFuelData }