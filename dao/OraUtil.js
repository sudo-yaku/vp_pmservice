var oracledb = require('oracledb');
var pool;
var Config = {};
var retries=2;
var failedAttempts=0;
var util = require('util');
var os = require('os');
const { exec } = require('child_process');


oracledb.fetchAsBuffer = [ oracledb.BLOB ];
oracledb.fetchAsString =[ oracledb.CLOB ];
oracledb.poolPingInterval = 20;

//Initialize the configurations for Oracle
var OraPool = function(dbConfig){
    console.log(dbConfig)
    dbConfig.odbConfig.connectString = dbConfig.odbConfig.host + ":" +dbConfig.odbConfig.port+ "/" + dbConfig.odbConfig.dbName;
    
    Config = dbConfig.odbConfig;
}

//Create the pool
OraPool.prototype.createPool = function (callback) {
    oracledb.createPool(Config,function onPoolCreated(error, p) {
        pool = p;
        callback(error, p);
    });
};

//Terminate the pool
OraPool.prototype.terminatePool = function() {
    pool.terminate(function(err) {
        if(err){
            logger.info("Error while terminating the pool"+err);
        }else{
            logger.info("Pool terminated successfully");
        }
    });
};


OraPool.prototype.getPool = function() {
    return pool;
};

//Get the connection - should not be called directly
OraPool.prototype.getConnection = function(callback) {
        pool.getConnection(function(err, connection) {
            callback(err, connection);
    });
};

//Execute the query and return the results as array - should not be called directly
OraPool.prototype.execute = function(sql, bindParams, callback, options) {
    var obj = this;
    
    var options = (options) ? options : {};
    //If maxrows are not set, get the default number of rows (10000)
    options.maxRows = options.maxRows || 10000;

    //If not specified, set autocommit to true
    options.autoCommit = options.autoCommit || true;
    options.isResultSet = options.isResultSet || false;
    options.rollbackNeeded = options.rollbackNeeded || false;
    options.outFormat =  oracledb.OBJECT;
   
    
    logger.info("Query to be executed - " + sql);
    logger.info("Bind params are - " + util.inspect(bindParams, showHidden=false, depth=20, colorize=true));
    logger.info("Options -  " + util.inspect(options, showHidden=false, depth=20, colorize=true));

    obj.getConnection(function(err, conn){
        if(err){
            logger.info("Error getting the connection - " + err);
            if(failedAttempts<retries && !['28000','01017'].includes(err.errorNum?.toString())){
                ++failedAttempts;
                logger.info(" Retrying the connection for " + failedAttempts);
                obj.execute(sql,bindParams,callback,options)
            }
            else{
                logger.info(" closing the connection as reached the maximum tries");
                logger.info("Error while connecting to the DB " + err);
                let triggerMail='kranthikiran.karra@verizon.com'
                let body = {
                    "body": `<p>Dear Team</p>
                            <p>${os.hostname()} :The Maximum no of retries have been done and connection failed due to:${err}.</p>
                            <p style="border:none;color:blue;font-size:medium;">Please find the DB details</p>
                            <table style="border:1px solid black;border-collapse:collapse;width:50%">
                            <tr style="border:1px solid black">
                            <th style="border:1px solid black;text-align:centre"><b>Service Name<b></th>
                            <th style="border:1px solid black;text-align:centre"><b>Host Name<b></th></tr>
                            <tr style="border:1px solid black"><td style="border:1px solid black;color:tomato;text-align:centre">${config.odbConfig.dbName}</td>
                            <td style="border:1px solid black;color:tomato;text-align:centre">${config.odbConfig.host}</td></tr>
                            </table>
                            <td style="border:none;color:red;font-size:medium;">Maximum number of retries are ${retries}</td>`
                            ,
                           
                    "recipients": [config.devDistro.emails],
                    "from": "Vendor Portal",
                    "sourceName": "Vendor Portal",
                    "transactionId": "Transaction_VP_PMService",
                    "cc": [],
                    "subject":`Verizon Vendor Portal db ${config.odbConfig.dbName} connection Failed -NON PROD`
                }
                let url = config.oneNotificationEmail.url;
                let args = {
                    headers: {
                        "Accept": "application/json",
                        "Content-Type": "application/json",
                        "Authorization": config.oneNotificationEmail.token
                    },
                    data: body
                };
                console.log('url',url)
                if (!global.sentEmail) {
                    restClient.post(url, args, function (resdata) {
                        global.sentEmail = true;
                        logger.info('sent email')
                        logger.info(resdata)
                        let resp = JSON.stringify(resdata);
                        logger.info(" Email sent" + resp);
                    }, function (err) {
                        logger.info('sent email failed', err);
                        logger.info(" Something went wrong while sending status email" + err);
                    });
                }
                //stop pm2 here
                if(['28000','01017'].includes(err?.errorNum?.toString())){
                exec('pm2 stop vp_pmservice',
                    (error, stdout, stderr) => {
                        console.log("stdout",stdout);
                        console.log("stderr",stderr);
                        if (error !== null) {
                            console.log(`exec error: ${error}`);
                        }
                    });
                }
                // process.exit(0);
                callback(err, null);
            }
        }else{
            try{
            conn.execute(sql, bindParams, options, function(err, results){
                if(err){
                    logger.info("Error while executing the query " + err);

                    if (options.rollbackNeeded) {
                        conn.rollback(function (err) {
                            if (err) {
                                console.error("Error while rollbacking the operation");
                                obj.releaseConnection(conn);
                            } else {
                                logger.info("rollbacked successfully");
                                obj.releaseConnection(conn);
                            }
                        });
                    } else {
                        obj.releaseConnection(conn);
                    }
                    // obj.releaseConnection(conn);
                    callback(err, null);
                }else{
                    //if(bindParams && bindParams.time)
                    //logger.info("Executed the query successfully " + util.inspect(results.outBinds, showHidden=false, depth=20, colorize=true ));
                    logger.info("DB options--"+ JSON.stringify(options))
                    if(!options.isResultSet) {
                        obj.releaseConnection(conn);
                    }
                    console.log("callback OraUtil",callback)
                    callback(null, results.rows,results.outBinds,results.rowsAffected, conn);
                }
            });
        }catch(error){
            console.log("in catch OraUtil",error)
            logger.info("Error executing query" + error)
            obj.releaseConnection(conn);
        }
        }

    });
};
OraPool.prototype.executeMany = function(sql, bindParams,  options,callback) {
    var obj = this;
    
    var options = (options) ? options : {};
    //If maxrows are not set, get the default number of rows (10000)
    options.maxRows = options.maxRows || 10000;

    //If not specified, set autocommit to true
    options.autoCommit = options.autoCommit || true;
    options.isResultSet = options.isResultSet || false;
    options.rollbackNeeded = options.rollbackNeeded || false;
    options.outFormat =  oracledb.OBJECT;
   
    
    logger.info("Query to be executed - " + sql);
    logger.info("Bind params are - " + util.inspect(bindParams, showHidden=false, depth=20, colorize=true));
    logger.info("Options -  " + util.inspect(options, showHidden=false, depth=20, colorize=true));

    obj.getConnection(function(err, conn){
        if(err){
            logger.info("Error getting the connection - " + err);
                logger.info(" closing the connection as reached the maximum tries");
                logger.info("Error while connecting to the DB " + err);
                callback(err, null);       
        }else{
            conn.executeMany(sql, bindParams, options, function(err, results){
                if(err){
                    logger.info("Error while executing the query " + err);

                    if (options.rollbackNeeded) {
                        conn.rollback(function (err) {
                            if (err) {
                                console.error("Error while rollbacking the operation");
                                obj.releaseConnection(conn);
                            } else {
                                logger.info("rollbacked successfully");
                                obj.releaseConnection(conn);
                            }
                        });
                    } else {
                        obj.releaseConnection(conn);
                    }
                    callback(err, null);
                }else{
                    //if(bindParams && bindParams.time)
                    logger.info("Executed the query successfully " + util.inspect(results.outBinds, showHidden=false, depth=20, colorize=true ));
                   if(!options.isResultSet) {
                        obj.releaseConnection(conn);
                    }
                    callback(null, results, conn);
                }
            });
        }

    });
};
//Release the connection - should not be called directly
OraPool.prototype.releaseConnection = function(connection) {
    connection.release(function(err) {
        if (err) {
            console.error("Error while releasing the connection " + err);
        }else{
            logger.info("Connection released successfully");
        }
    });
};

module.exports.OraPool = OraPool;
module.exports.OBJECT = oracledb.OBJECT;
module.exports.ARRAY = oracledb.ARRAY;