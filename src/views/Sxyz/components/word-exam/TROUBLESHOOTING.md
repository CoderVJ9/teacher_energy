# Word 试卷解析组件 - 问题排查指南

## 当前功能状态

### ✅ 已实现功能

1. **DOCX 文档上传和解析**
   - 支持 DOCX 格式文档
   - 自动识别题号（1.、第1题、1、等格式）
   - 提取题目内容和选项
   - 解析选项（A、B、C、D等）

2. **图片提取**
   - 使用 mammoth.js 和 JSZip 提取图片
   - 将图片转换为 base64 格式
   - 在预览中正确显示图片

3. **题目选择和管理**
   - 题目选择对话框
   - 按题号范围导出
   - 随机选择题目导出

4. **文本版导出**
   - 使用 SimpleExporter 导出纯文本版本
   - 图片用占位符表示

### ⚠️ 存在问题

1. **图片导出问题**
   - docx 库的 ImageRun API 在 9.5.1 版本中可能有类型问题
   - 图片在导出的 DOCX 中可能不显示

## 调试步骤

### 1. 检查图片是否被正确解析

```javascript
// 点击"调试图片信息"按钮，查看控制台输出
// 应该能看到每个题目的图片数量和 base64 数据
```

### 2. 验证图片数据格式

```javascript
// 在控制台中检查图片数据
console.log(examData.value.questions[0].images[0])
// 应该看到类似 "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAA..." 的格式
```

### 3. 测试文本版导出

- 使用"导出文本版"按钮测试基本的 DOCX 导出功能
- 如果文本版正常，说明 docx 库基本功能正常

## 可能的解决方案

### 方案1：降级 docx 库版本

```bash
npm install docx@8.5.0
```

### 方案2：使用不同的图片处理方式

```typescript
// 在 DocxExporter 中尝试不同的 ImageRun 参数
new ImageRun({
  data: buffer,
  transformation: {
    width: 400,
    height: 300,
  },
  // 尝试添加这些参数
  type: 'png',
  altText: '题目图片',
})
```

### 方案3：使用 Media 对象

```typescript
// 创建 Media 对象然后引用
const media = Media.addImage(doc, buffer, 400, 300)
// 然后在段落中引用
```

## 当前调试信息

组件已添加详细的调试信息：

- 解析时会输出图片提取信息
- 导出时会显示每个题目的图片数量
- 图片处理失败时会显示错误信息

## 使用建议

1. **测试流程**：
   - 先上传包含图片的 DOCX 文档
   - 点击"调试图片信息"查看解析结果
   - 使用"导出文本版"测试基本功能
   - 再尝试完整的图片导出

2. **文档格式要求**：
   - 题号格式要规范（1.、第1题等）
   - 选项格式要正确（A.、B.等）
   - 图片不要过大（建议 < 500KB）

3. **浏览器兼容性**：
   - 建议使用 Chrome 或 Firefox
   - 确保浏览器支持 File API 和 ArrayBuffer

## 后续改进计划

1. 修复 ImageRun 的类型问题
2. 添加图片压缩功能
3. 支持更多图片格式
4. 优化大文件处理性能
5. 添加导出进度显示
