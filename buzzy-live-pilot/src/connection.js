// Deadlines bound the UI wait, not the SDK operation: a queued write may still commit.
export function deadline(promise,ms=15000,message='Connection is taking too long. Check your connection and try again.'){
 let timer;return Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(new Error(message),{code:'network/timeout'})),ms);})]).finally(()=>clearTimeout(timer));
}
