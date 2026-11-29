using System;
using System.Globalization;
using System.IO;
using System.Runtime.InteropServices;
using System.Security.AccessControl;
using Microsoft.Win32.SafeHandles;

static class PoolFileWindows
{
    const AccessControlSections Sections =
        AccessControlSections.Access | AccessControlSections.Owner | AccessControlSections.Group;

    [StructLayout(LayoutKind.Sequential)]
    struct FileInfo
    {
        public uint Attributes, CreatedLow, CreatedHigh, AccessedLow, AccessedHigh, WrittenLow, WrittenHigh;
        public uint Volume, SizeHigh, SizeLow, Links, IndexHigh, IndexLow;
    }

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool GetFileInformationByHandle(SafeFileHandle handle, out FileInfo info);

    static string FileId(FileStream stream)
    {
        FileInfo info;
        if (!GetFileInformationByHandle(stream.SafeFileHandle, out info)) throw new IOException();
        ulong index = ((ulong)info.IndexHigh << 32) | info.IndexLow;
        if (index == 0) throw new IOException();
        return String.Format(CultureInfo.InvariantCulture, "{0}:{1}", info.Volume, index);
    }

    static string AccessRules(FileSecurity security)
    {
        var raw = new RawSecurityDescriptor(security.GetSecurityDescriptorBinaryForm(), 0);
        if (raw.DiscretionaryAcl == null) throw new UnauthorizedAccessException();
        // Windows records auto-inheritance history separately from the rules and protection flag.
        raw.SetFlags(raw.ControlFlags & ~ControlFlags.DiscretionaryAclAutoInherited);
        return raw.GetSddlForm(Sections);
    }

    static int Main(string[] args)
    {
        if (args.Length != 2) return 1;
        try
        {
            using (var source = new FileStream(args[0], FileMode.Open, FileSystemRights.ReadPermissions,
                FileShare.ReadWrite | FileShare.Delete, 4096, FileOptions.None))
            {
                var original = source.GetAccessControl();
                var expected = AccessRules(original);
                var stageRights = FileSystemRights.WriteData | FileSystemRights.ReadPermissions;
                using (var stage = new FileStream(args[1], FileMode.CreateNew, stageRights,
                    FileShare.Read, 4096, FileOptions.None, original))
                {
                    if (AccessRules(stage.GetAccessControl()) != expected) return 1;
                    Console.WriteLine(FileId(source) + ":" + FileId(stage));
                }
            }
            return 0;
        }
        catch (Exception) { return 1; }
    }
}
