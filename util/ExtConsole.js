
(function() {
    var exLog = console;
    console.deepLog = function(val) {
      try{
        console.log(JSON.stringify(val, null, 4));
      }catch(ex){
        console.log(val);
      }
    }
})()