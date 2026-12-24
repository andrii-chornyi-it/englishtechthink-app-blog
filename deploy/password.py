import os,sys,hashlib,getpass
if sys.argv[1:]==['--test']:
    pwd=os.environ['TEST_PASS']
else:
    pwd=getpass.getpass('New English editor password (14-100 ASCII characters): ')
    if not (pwd.isascii() and pwd.isprintable() and 14<=len(pwd)<=100 and pwd==getpass.getpass('Repeat password: ')):
        sys.exit('Passwords differ or invalid length. Try again.')
salt=os.urandom(16)
print(salt.hex()+':'+hashlib.scrypt(pwd.encode(),salt=salt,n=32768,r=8,p=3,maxmem=67108864,dklen=32).hex())
