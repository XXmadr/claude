import { findByProps } from "@metro";

import { NativeFileModule } from "./modules";

const MAX_TEXT_FILE_SIZE = 5 * 1024 * 1024;

// Discord ships either react-native-document-picker or its successor @react-native-documents/picker
const getLegacyPicker = () => findByProps("pickSingle", "isCancel");
const getPicker = () => findByProps("pick", "keepLocalCopy");

interface PickedFile {
    size?: number | null;
    /** Copy of the file in the app's cache, which the file module can read unlike content:// URIs */
    localUri: string;
}

async function pickFile(): Promise<PickedFile> {
    const picker = getPicker();
    if (picker?.pick && picker.keepLocalCopy) {
        const [file] = await picker.pick({ type: ["*/*"] });
        const [copy] = await picker.keepLocalCopy({
            files: [{ uri: file.uri, fileName: "picked-file" }],
            destination: "cachesDirectory",
        });
        if (copy.status !== "success") throw new Error(copy.copyError ?? "Could not open the file");
        return { size: file.size, localUri: copy.localUri };
    }

    const legacyPicker = getLegacyPicker();
    if (legacyPicker?.pickSingle) {
        const file = await legacyPicker.pickSingle({ type: "*/*", mode: "open", copyTo: "cachesDirectory" });
        if (!file.fileCopyUri) throw new Error(file.copyError ?? "Could not open the file");
        return { size: file.size, localUri: file.fileCopyUri };
    }

    throw new Error("This Discord version has no file picker");
}

export function isFilePickerSupported() {
    return Boolean(getPicker()?.pick || getLegacyPicker()?.pickSingle);
}

/**
 * Lets the user choose a file and reads it as text
 * @returns The file's content, or null if the user cancelled
 */
export async function pickTextFile(): Promise<string | null> {
    let file: PickedFile;

    try {
        file = await pickFile();
    } catch (e: any) {
        // Newer and legacy picker respectively
        if (e?.code === "OPERATION_CANCELED" || e?.code === "DOCUMENT_PICKER_CANCELED") return null;
        throw e;
    }

    if (file.size && file.size > MAX_TEXT_FILE_SIZE) throw new Error("This file is too large");

    // Android may give either file:/path or file:///path
    const path = decodeURIComponent(file.localUri.replace(/^file:(\/\/)?/, ""));
    return NativeFileModule.readFile(path, "utf8");
}
