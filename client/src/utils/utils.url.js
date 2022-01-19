let url = window.location.href;

export function extractUrlParameter(name) {
    name = name.replace(/[\[\]]/g, '\\$&');
    let regex = new RegExp('[?&]' + name + '(=([^&#]*)|&|#|$)'), results = regex.exec(url);
    if (!results)
        return null;
    if (!results[2])
        return '';
    return decodeURIComponent(results[2].replace(/\+/g, ' '));
  }

  export function makeUrlParams(option,space) {
    let password = '';
    
    if(space.current.password) {
      password = `&pass=${space.current.password}`;
    }
  
    if(!option || option.length === 0) {
      option = ``;
    }
  
    return `?address=${space.current.spaceID}${password}&audio=${true}&video=${true}&autostart=true${option}`;
  }

  export function makeUrl(space) {
    return window.location.protocol + '//' + window.location.host + window.location.pathname + makeUrlParams(null,space);
  }