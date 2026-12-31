let modifiedHeaders = $response.headers;
modifiedHeaders['Key'] = 'whatever';
modifiedHeaders['subscription-userinfo'] = 'upload=322122547200; download=322122547200; total=1073741824000; expire=1703930400';

let modifiedStatus = 'HTTP/1.1 200 OK';

$done({status: modifiedStatus, headers : modifiedHeaders});
