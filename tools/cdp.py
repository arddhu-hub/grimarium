"""Minimal stdlib CDP client, exclusively for the isolated headless test browser."""
import socket,base64,os,json,struct,urllib.parse
class CDP:
 def __init__(self,url):
  parsed=urllib.parse.urlparse(url)
  if parsed.hostname not in ('127.0.0.1','localhost'):raise ValueError('Local test browser only')
  self.socket=socket.create_connection((parsed.hostname,parsed.port),timeout=45);self.reader=self.socket.makefile('rb');self.number=0
  key=base64.b64encode(os.urandom(16)).decode()
  self.socket.sendall(('GET '+parsed.path+' HTTP/1.1\r\nHost: '+parsed.netloc+'\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: '+key+'\r\nSec-WebSocket-Version: 13\r\n\r\n').encode())
  status=self.reader.readline()
  if b'101' not in status:raise RuntimeError(status.decode())
  while self.reader.readline()!=b'\r\n':pass
 def send(self,data,opcode=1):
  if isinstance(data,str):data=data.encode()
  mask=os.urandom(4);length=len(data);header=bytes([0x80|opcode])
  if length<126:header+=bytes([0x80|length])
  elif length<65536:header+=bytes([0xfe])+struct.pack('!H',length)
  else:header+=bytes([0xff])+struct.pack('!Q',length)
  self.socket.sendall(header+mask+bytes(byte^mask[i%4] for i,byte in enumerate(data)))
 def receive(self):
  result=b''
  while True:
   first,second=self.reader.read(2);length=second&127
   if length==126:length=struct.unpack('!H',self.reader.read(2))[0]
   elif length==127:length=struct.unpack('!Q',self.reader.read(8))[0]
   mask=self.reader.read(4) if second&128 else None;data=self.reader.read(length)
   if mask:data=bytes(byte^mask[i%4] for i,byte in enumerate(data))
   if first&15==9:self.send(data,10);continue
   if first&15==8:raise RuntimeError('Test browser closed socket')
   result+=data
   if first&128:return json.loads(result)
 def call(self,method,params=None):
  self.number+=1;number=self.number;self.send(json.dumps({'id':number,'method':method,'params':params or {}}))
  while True:
   message=self.receive()
   if message.get('id')==number:
    if 'error' in message:raise RuntimeError(str(message['error']))
    return message.get('result',{})
 def evaluate(self,expression):
  result=self.call('Runtime.evaluate',{'expression':expression,'returnByValue':True,'awaitPromise':True})
  if 'exceptionDetails' in result:raise RuntimeError(str(result['exceptionDetails']))
  return result.get('result',{}).get('value')
 def close(self):self.reader.close();self.socket.close()
