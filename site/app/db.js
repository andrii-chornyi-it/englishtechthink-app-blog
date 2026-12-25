import mysql from 'mysql2/promise'
import {readFileSync} from 'node:fs'
let pool
export async function rows(sql,args=[]){
 pool ??= mysql.createPool({socketPath:process.env.DB_SOCKET||'/run/mysqld/mysqld.sock',user:process.env.DB_USER,database:process.env.DB_NAME,password:readFileSync(process.env.DB_FILE,'utf8').trim(),connectionLimit:4,charset:'utf8mb4',dateStrings:true})
 return (await pool.execute(sql,args))[0]
}
