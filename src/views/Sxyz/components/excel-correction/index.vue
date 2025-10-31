<template>
  <div>
    <!--  1.批量处理错题 -->
    <el-upload
      class="upload-demo"
      ref="excelUpload"
      v-model:file-list="excelFileList"
      @exceed="handleExcelExceed"
      :auto-upload="false"
      :limit="1"
      accept=".xlsx,.xls"
      @change="handleChange"
    >
      <template #trigger>
        <el-button type="primary">点击上传Excel错题</el-button>
      </template>
      <template #tip>
        <div class="el-upload__tip">支持XLSX格式</div>
      </template>
    </el-upload>

    <!-- 2. 解析结果展示：表格形式 -->
    <div class="result-container" v-if="excelData.length">
      <h3>解析结果:（共 {{ excelData.length }} 条数据）</h3>
      <table border="1" cellpadding="8" cellspacing="0">
        <!-- 表头 -->
        <thead>
          <tr>
            <th v-for="(header, idx) in excelHeaders" :key="idx">
              {{ header }}
            </th>
          </tr>
        </thead>
        <!-- 数据行 -->
        <tbody>
          <tr v-for="(row, rowIdx) in excelData" :key="rowIdx">
            <td v-for="(cell, colIdx) in row" :key="colIdx">
              {{ cell }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 3. 错误提示 -->
    <div class="error-message" v-if="errorMsg">❌ {{ errorMsg }}</div>
  </div>
</template>
<script setup lang="ts">
import * as XLSX from 'xlsx'
import {
  genFileId,
  type UploadInstance,
  type UploadProps,
  type UploadRawFile,
  type UploadUserFile,
} from 'element-plus'
defineOptions({ name: 'excel-correction' })

const excelUpload = useTemplateRef<UploadInstance>('excelUpload')
const excelFileList = ref<UploadUserFile[]>([])

// 响应式数据：解析结果、表头、错误信息
const excelData = ref<string[][]>([]) // 解析后的表格数据（JSON 数组）
const excelHeaders = ref<string[]>([]) // 表格表头（第一行数据）
const errorMsg = ref('') // 错误提示信息

const handleExcelExceed: UploadProps['onExceed'] = (files) => {
  excelUpload.value!.clearFiles()
  const file = files[0] as UploadRawFile
  file.uid = genFileId()
  excelUpload.value!.handleStart(file)
}

const handleChange = (file: UploadUserFile) => {
  const reader = new FileReader()
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target!.result as ArrayBuffer)
      const workbook = XLSX.read(data, { type: 'array', cellDates: true, cellText: false })

      // 4. 提取第一个工作表的数据（默认解析第一个 sheet）
      const firstSheetName = workbook.SheetNames[0] // 第一个工作表名称
      const worksheet = workbook.Sheets[firstSheetName!] // 第一个工作表对象

      // 5. 将工作表转为 JSON 数组（xlsx 工具方法）
      // header: 1 → 输出二维数组（第一行为表头，后续为数据）
      const jsonData = XLSX.utils.sheet_to_json<string[]>(worksheet!, {
        header: 1,
        defval: '', // 空单元格填充为 ''（避免 undefined）
        raw: false, // 禁用原始值（确保日期、数字正常显示）
      })
      console.log('jsonData = ', jsonData)

      // 6. 分离表头和数据（若有数据）
      if (jsonData.length > 0) {
        excelHeaders.value = jsonData[0] as string[] // 第一行作为表头
        excelData.value = jsonData.slice(1) as string[][] // 剩余行作为数据
      } else {
        errorMsg.value = 'Excel 文件为空，无数据可解析！'
        excelData.value = []
        excelHeaders.value = []
      }
    } catch (err) {
      // 捕获解析错误（如文件损坏、格式不兼容）
      if (err instanceof Error) {
        errorMsg.value = `解析失败：${err.message}`
        excelData.value = []
        excelHeaders.value = []
      }
    }
  }
  reader.readAsArrayBuffer(file.raw!)
}
</script>
