import React, { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';

interface FileDropzoneProps {
  onFilesSelected: (files: File[]) => void;
  accept?: Record<string, string[]>;
  multiple?: boolean;
  disabled?: boolean;
}

export default function FileDropzone({
  onFilesSelected,
  accept = { 'application/pdf': ['.pdf'] },
  multiple = true,
  disabled = false,
}: FileDropzoneProps) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      console.log('FileDropzone onDrop: Received files:', acceptedFiles.length);
      acceptedFiles.forEach((file, i) => {
        console.log(
          `FileDropzone onDrop: File ${i}:`,
          file.name,
          file.type,
          file.size,
        );
      });
      if (acceptedFiles.length > 0) {
        onFilesSelected(acceptedFiles);
      }
    },
    [onFilesSelected],
  );

  const { getRootProps, getInputProps, isDragActive, isDragReject } =
    useDropzone({
      onDrop,
      accept,
      multiple,
      disabled,
    });

  return (
    <div
      {...getRootProps()}
      className={`
        relative p-8 border-2 border-dashed rounded-xl transition-all cursor-pointer
        ${isDragActive && !isDragReject ? 'border-primary-500 bg-primary-50 dark:bg-primary-900/10' : ''}
        ${isDragReject ? 'border-red-500 bg-red-50 dark:bg-red-900/10' : ''}
        ${!isDragActive && !isDragReject ? 'border-gray-300 dark:border-dark-600 hover:border-primary-400 dark:hover:border-primary-600 hover:bg-gray-50 dark:hover:bg-dark-700/50' : ''}
        ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
      `}
    >
      <input {...getInputProps()} />

      <div className='flex flex-col items-center justify-center text-center'>
        <div
          className={`w-16 h-16 mb-4 rounded-full flex items-center justify-center ${
            isDragActive
              ? 'bg-primary-100 dark:bg-primary-900/30'
              : 'bg-gray-100 dark:bg-dark-700'
          }`}
        >
          {isDragReject ? (
            <svg
              className='w-8 h-8 text-red-500'
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M6 18L18 6M6 6l12 12'
              />
            </svg>
          ) : (
            <svg
              className={`w-8 h-8 ${isDragActive ? 'text-primary-600 dark:text-primary-400' : 'text-gray-400 dark:text-gray-500'}`}
              fill='none'
              stroke='currentColor'
              viewBox='0 0 24 24'
            >
              <path
                strokeLinecap='round'
                strokeLinejoin='round'
                strokeWidth={2}
                d='M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12'
              />
            </svg>
          )}
        </div>

        {isDragReject ? (
          <>
            <p className='text-red-600 dark:text-red-400 font-medium'>
              Unsupported file type
            </p>
            <p className='mt-1 text-sm text-red-500 dark:text-red-400/80'>
              Only PDF files are accepted
            </p>
          </>
        ) : isDragActive ? (
          <>
            <p className='text-primary-600 dark:text-primary-400 font-medium'>
              Drop your files here
            </p>
            <p className='mt-1 text-sm text-primary-500 dark:text-primary-400/80'>
              Release to upload
            </p>
          </>
        ) : (
          <>
            <p className='text-gray-700 dark:text-gray-300 font-medium'>
              Drag & drop PDF files here
            </p>
            <p className='mt-1 text-sm text-gray-500 dark:text-gray-400'>
              or{' '}
              <span className='text-primary-600 dark:text-primary-400 hover:underline'>
                click to browse
              </span>
            </p>
            <p className='mt-3 text-xs text-gray-400 dark:text-gray-500'>
              Supports: PDF files up to 50MB
            </p>
          </>
        )}
      </div>
    </div>
  );
}
