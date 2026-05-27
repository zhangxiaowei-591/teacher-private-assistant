import { DownloadIcon, LoaderIcon, PackageIcon } from "lucide-react";
import { Fragment, useCallback, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { urlOfArtifact } from "@/core/artifacts/utils";
import { useI18n } from "@/core/i18n/hooks";
import { installSkill } from "@/core/skills/api";
import { exportMarkdownAsWordDocument } from "@/core/threads/export";
import {
  getFileExtensionDisplayName,
  getFileIcon,
  getFileName,
} from "@/core/utils/files";
import { cn } from "@/lib/utils";

import { useArtifacts } from "./context";

export function ArtifactFileList({
  className,
  files,
  threadId,
}: {
  className?: string;
  files: string[];
  threadId: string;
}) {
  const { t } = useI18n();
  const { select: selectArtifact, setOpen } = useArtifacts();
  const [installingFile, setInstallingFile] = useState<string | null>(null);
  const [exportingWordFile, setExportingWordFile] = useState<string | null>(
    null,
  );

  const handleClick = useCallback(
    (filepath: string) => {
      selectArtifact(filepath);
      setOpen(true);
    },
    [selectArtifact, setOpen],
  );

  const handleInstallSkill = useCallback(
    async (e: React.MouseEvent, filepath: string) => {
      e.stopPropagation();
      e.preventDefault();

      if (installingFile) return;

      setInstallingFile(filepath);
      try {
        const result = await installSkill({
          thread_id: threadId,
          path: filepath,
        });
        if (result.success) {
          toast.success(result.message);
        } else {
          toast.error(result.message || "Failed to install skill");
        }
      } catch (error) {
        console.error("Failed to install skill:", error);
        toast.error("Failed to install skill");
      } finally {
        setInstallingFile(null);
      }
    },
    [threadId, installingFile],
  );

  const handleExportMarkdownAsWord = useCallback(
    async (e: React.MouseEvent, filepath: string) => {
      e.stopPropagation();
      e.preventDefault();

      if (exportingWordFile) return;

      setExportingWordFile(filepath);
      try {
        const response = await fetch(
          urlOfArtifact({
            filepath,
            threadId,
          }),
        );
        if (!response.ok) {
          throw new Error(`Failed to fetch artifact: ${response.status}`);
        }
        const markdown = await response.text();
        const title = getFileName(filepath).replace(/\.md$/i, "") || "教学设计";
        exportMarkdownAsWordDocument(markdown, title);
        toast.success(t.common.exportSuccess);
      } catch (error) {
        console.error("Failed to export artifact as Word:", error);
        toast.error("Word 文档导出失败");
      } finally {
        setExportingWordFile(null);
      }
    },
    [exportingWordFile, t.common.exportSuccess, threadId],
  );

  return (
    <ul className={cn("flex w-full flex-col gap-4", className)}>
      {files.map((file) => {
        const canExportWord = file.toLowerCase().endsWith(".md");
        const wordFilename = getFileName(file).replace(/\.md$/i, ".docx");
        return (
          <Fragment key={file}>
            <Card
              className="relative cursor-pointer p-3"
              onClick={() => handleClick(file)}
            >
              <CardHeader className="grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 pr-2 pl-1">
                <CardTitle className="relative min-w-0 pl-8 leading-tight [overflow-wrap:anywhere] break-words">
                  <div className="min-w-0">{getFileName(file)}</div>
                  <div className="absolute top-2 -left-0.5">
                    {getFileIcon(file, "size-6")}
                  </div>
                </CardTitle>
                <CardDescription className="min-w-0 pl-8 text-xs">
                  {getFileExtensionDisplayName(file)} file
                </CardDescription>
                <CardAction className="row-span-1 flex items-center gap-1 self-center">
                  {file.endsWith(".skill") && (
                    <Button
                      variant="ghost"
                      disabled={installingFile === file}
                      onClick={(e) => handleInstallSkill(e, file)}
                    >
                      {installingFile === file ? (
                        <LoaderIcon className="size-4 animate-spin" />
                      ) : (
                        <PackageIcon className="size-4" />
                      )}
                      {t.common.install}
                    </Button>
                  )}
                  <Button variant="ghost" asChild>
                    <a
                      href={urlOfArtifact({
                        filepath: file,
                        threadId: threadId,
                        download: true,
                      })}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <DownloadIcon className="size-4" />
                      {t.common.download}
                    </a>
                  </Button>
                </CardAction>
              </CardHeader>
            </Card>
            {canExportWord && (
              <Card
                className="relative cursor-pointer p-3"
                onClick={(e) => handleExportMarkdownAsWord(e, file)}
              >
                <CardHeader className="grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 pr-2 pl-1">
                  <CardTitle className="relative min-w-0 pl-8 leading-tight [overflow-wrap:anywhere] break-words">
                    <div className="min-w-0">{wordFilename}</div>
                    <div className="absolute top-2 -left-0.5">
                      {getFileIcon(wordFilename, "size-6")}
                    </div>
                  </CardTitle>
                  <CardDescription className="min-w-0 pl-8 text-xs">
                    Word 文档
                  </CardDescription>
                  <CardAction className="row-span-1 flex items-center gap-1 self-center">
                    <Button
                      variant="ghost"
                      disabled={exportingWordFile === file}
                      onClick={(e) => handleExportMarkdownAsWord(e, file)}
                    >
                      {exportingWordFile === file ? (
                        <LoaderIcon className="size-4 animate-spin" />
                      ) : (
                        <DownloadIcon className="size-4" />
                      )}
                      {t.common.download}
                    </Button>
                  </CardAction>
                </CardHeader>
              </Card>
            )}
          </Fragment>
        );
      })}
    </ul>
  );
}
