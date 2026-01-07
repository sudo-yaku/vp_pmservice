var _ = require('lodash');
var SitesData = function(obj) {

  if (obj === undefined) return construct();
    this.SITE_UNID = obj[0].substring(1);
    this.MARKET   = obj[1] ? obj[1].trim() : "";  
    this.SUB_MARKET   = obj[2] ? obj[2].trim() : "";  
    this.SWITCH = obj[3] ? obj[3].trim() : "";
    this.DIRECTION = obj[4];
    this.SITE_NAME = obj[5];
    this.MDG_ID = obj[6];
    this.SITE_STATUS = obj[7];
    this.LATITUDE_DECIMAL = obj[8];
    this.LONGITUDE_DECIMAL = obj[9];
    this.USER_ID = obj[10];
    this.ZIP  = obj[11]; 
    this.ADDRESS = obj[12];
    this.GEN_REMAINING_HOURS = obj[13];
    this.SITE_ID  = obj[14]; 
    this.EMIS_HAS_GENERATOR = obj[15];
    this.FUZE_GAS_DIESEL_RESTR = obj[16];
    this.DIESEL_RESTRICTED = obj[17];
    this.GEN_PORTABLE_COMPATIBLE = obj[18];
    this.GEN_PORTABLE_PLUG = obj[19];
    this.GEN_PORTABLE_PLUG_TYPE  = obj[20]; 
    this.GEN_PORTABLE_PLUG_DESC = obj[21];
    this.GEN_STATUS = obj[22];
};

var construct = function() {};

module.exports = SitesData;
