// Disk usage provider. Uses Gio filesystem info on the root mount point.

import Gio from 'gi://Gio';

export function readDisk() {
    try {
        const file = Gio.File.new_for_path('/');
        const info = file.query_filesystem_info(
            Gio.FILE_ATTRIBUTE_FILESYSTEM_USED + ',' +
            Gio.FILE_ATTRIBUTE_FILESYSTEM_SIZE,
            null);

        const used = info.get_attribute_uint64(Gio.FILE_ATTRIBUTE_FILESYSTEM_USED);
        const total = info.get_attribute_uint64(Gio.FILE_ATTRIBUTE_FILESYSTEM_SIZE);

        if (total <= 0)
            return { used: 0, total: 0, percent: 0 };

        const percent = 100 * (used / total);
        return { used, total, percent };
    } catch (e) {
        // Root mount may be unavailable in some sandboxes; return zeros.
        return { used: 0, total: 0, percent: 0 };
    }
}
