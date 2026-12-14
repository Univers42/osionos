// The options an owner puts in front of their key in a machine's authorized_keys (ruling MW16): the
// write list is the sftp requests ASAP sends, and no others (no copy-data, no symlink, no setstat).
// internal-sftp has no flag that holds the key to one folder without root, so no line here says so.
export const WRITE_KEY_OPTIONS =
  'restrict,command="internal-sftp -p open,close,read,write,lstat,stat,fstat,fsetstat,opendir,readdir,realpath,mkdir,remove,rmdir,rename,posix-rename,fsync,hardlink,statvfs"';

export const BROWSE_ONLY_KEY_OPTIONS = 'restrict,command="internal-sftp -R"';

export const KEY_LIMIT_LINE = "This limits the key to file access, with no shell. It can still change any file your account can on that machine.";

export const KEY_OPTIONS_LABEL = "Put this in front of your public key, on the same line, followed by a space:";
