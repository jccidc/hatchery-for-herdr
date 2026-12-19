// No session inspection, process management or startup hooks in the portable layout.
export const personal=false;
export class SleepController {}
export const restoring=()=>new Set();
export const onRestart=()=>false;
export const inspect=()=>({error:"Unavailable"});
export const requestSleep=()=>false;
export const cancelSleep=()=>false;
export const requestWake=()=>false;
