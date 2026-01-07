var SwitchContact = function(obj, switchUnid){

    if(obj === undefined) return construct();
    this.role = "";
    this.name = obj.name;
    this.title = obj.title;
    this.email = obj.email;
    this.phone = obj.phone;
    this.mgr_id = obj.mgr_id ? obj.mgr_id : "";
    this.tech_id = obj.tech_id ? obj.tech_id : "";
    this.altphone = obj.alt_phone;
};

var construct = function(){
};

module.exports = SwitchContact;
