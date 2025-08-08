"use client"

import { useState, useEffect } from 'react'

export default function DebugTemplatePage() {
  const [debugData, setDebugData] = useState<any>(null)
  const [loading, setLoading] = useState(false)

  const testTemplate = async () => {
    setLoading(true)
    try {
      const response = await fetch('/api/templates/debug-template')
      const data = await response.json()
      setDebugData(data)
      console.log('Debug data:', data)
    } catch (error) {
      console.error('Error testing template:', error)
    } finally {
      setLoading(false)
    }
  }

  const testProcess = async () => {
    setLoading(true)
    try {
      const testData = {
        userName: 'John Doe',
        userDepartment: 'IT',
        userRole: 'Developer',
        userEmail: 'john@example.com',
        equipmentName: 'Laptop',
        equipmentSerial: 'SN123456',
        assignmentDate: '2024-01-01',
        equipmentModel: 'ThinkPad X1',
        screenProblem: 'Cracked screen',
        keyboardProblem: 'Missing keys',
        mouseProblem: 'Not working',
        lossProblem: '',
        theftProblem: '',
        motherboardProblem: '',
        otherProblem: '',
        comments: 'Test comment',
        currentDate: new Date().toISOString().split('T')[0]
      }

      const response = await fetch('/api/templates/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          templateName: 'template.docx',
          data: testData,
          outputFormat: 'pdf'
        }),
      })

      const result = await response.json()
      console.log('Process result:', result)
      setDebugData(result)
    } catch (error) {
      console.error('Error testing process:', error)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-bold mb-4">Template Debug Page</h1>
      
      <div className="space-y-4 mb-6">
        <button 
          onClick={testTemplate}
          disabled={loading}
          className="px-4 py-2 bg-blue-500 text-white rounded disabled:opacity-50"
        >
          {loading ? 'Loading...' : 'Test Template Variables'}
        </button>
        
        <button 
          onClick={testProcess}
          disabled={loading}
          className="px-4 py-2 bg-green-500 text-white rounded disabled:opacity-50 ml-2"
        >
          {loading ? 'Processing...' : 'Test Process Template'}
        </button>
      </div>

      {debugData && (
        <div className="space-y-4">
          <h2 className="text-xl font-semibold">Debug Results:</h2>
          
          <div className="bg-gray-100 p-4 rounded">
            <h3 className="font-semibold mb-2">Template Variables Found:</h3>
            <pre className="text-sm overflow-auto">
              {JSON.stringify(debugData.templateVariables || debugData.debug?.templateVariables, null, 2)}
            </pre>
          </div>

          <div className="bg-gray-100 p-4 rounded">
            <h3 className="font-semibold mb-2">Data Keys Sent:</h3>
            <pre className="text-sm overflow-auto">
              {JSON.stringify(debugData.dataKeys || debugData.debug?.dataKeys, null, 2)}
            </pre>
          </div>

          <div className="bg-gray-100 p-4 rounded">
            <h3 className="font-semibold mb-2">Missing Variables:</h3>
            <pre className="text-sm overflow-auto">
              {JSON.stringify(debugData.missingVariables || debugData.debug?.missingVariables, null, 2)}
            </pre>
          </div>

          <div className="bg-gray-100 p-4 rounded">
            <h3 className="font-semibold mb-2">Full Debug Data:</h3>
            <pre className="text-sm overflow-auto max-h-96">
              {JSON.stringify(debugData, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  )
}
