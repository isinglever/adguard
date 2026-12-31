/**
 * Remove the image size suffix from the request URL and path.
 * Assumes a filename such as VNa4mmSS_normal.jpg with no query string.
 */



let url = $request.url;
let path = $request.path;

let index1 = url.lastIndexOf('_'); // return the final _ index
let index2 = path.lastIndexOf('_');
let index3 = url.lastIndexOf('.');

let str1 = url.substr(0, index1);
let str2 = url.substr(index3);
let str3 = path.substr(0, index2);


let modifiedPath = str3 + str2;
let modifiedURL = str1 + str2;


$done({url: modifiedURL, path: modifiedPath});
// $done({path : modifiedPath});
// $done({}); // Not changed.
