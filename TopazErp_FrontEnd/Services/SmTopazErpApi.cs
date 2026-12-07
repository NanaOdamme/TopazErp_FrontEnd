using System.Text;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;
using TopazErp_FrontEnd.Models;
using TopazErp_FrontEnd.Utils;

namespace TopazErp_FrontEnd.Services;

public partial class SmTopazErpApi: ISmTopazErpApi
{
    private readonly ClaimsHelper _claimsHelper;
    private readonly ILogger<SmTopazErpApi> _logger;
    private readonly HttpClient _httpClient;
    private string _apiBaseUrl;
    private string _authUrl;

    public SmTopazErpApi(ClaimsHelper claimsHelper, ILogger<SmTopazErpApi> logger, HttpClient httpClient, IConfiguration configuration)
    {
        _claimsHelper = claimsHelper;
        _logger = logger;
        _httpClient = httpClient;
        _apiBaseUrl = configuration["TopazErpApi:BaseUrl"];
        _authUrl = configuration["TopazErpApi:AuthUrl"];
    }
    
    //School Manager
//academic years
 public async Task<AcademicYearResponse> GetAcademicYears()
    {
        var authToken = _claimsHelper.GetAuthToken();
        
        string url = $"{_apiBaseUrl}AcademicYear/ListAll";
        
        
        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string json = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<AcademicYearResponse>(json);
        }

        return new AcademicYearResponse { };
    }
    
    public async Task<BaseApiResponse> CreateAcademicYear(object dto)
    {
        var authToken = _claimsHelper.GetAuthToken();
        
        string url = $"{_apiBaseUrl}AcademicYear/Create";

        var request = new HttpRequestMessage(HttpMethod.Post, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");
        request.Content = JsonContent.Create(dto);  

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string responseData = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
        }

        return new BaseApiResponse { };
    }
    
    public async Task<BaseApiResponse> UpdateAcademicYear(object dto)
    {
        var authToken = _claimsHelper.GetAuthToken();
        string url = $"{_apiBaseUrl}AcademicYear/Update";

        var request = new HttpRequestMessage(HttpMethod.Put, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");
        request.Content = JsonContent.Create(dto);  

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string responseData = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
        }

        return new BaseApiResponse { };
    }
    
    public async Task<BaseApiResponse> DeleteAcademicYear(Guid id)
    {
        var authToken = _claimsHelper.GetAuthToken();
        string url = $"{_apiBaseUrl}AcademicYear/Delete?id={id}";
        
        using var request = new HttpRequestMessage(HttpMethod.Delete, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");

        using var response = await _httpClient.SendAsync(request);
        var responseData = await response.Content.ReadAsStringAsync();
        
        if (!response.IsSuccessStatusCode)
        {
            throw new HttpRequestException(
                $"AcademicYear deletion failed ({(int)response.StatusCode}): {responseData}");
        }

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? throw new InvalidOperationException(
                   "The AcademicYear Delete API returned an empty or invalid response.");
    }
    public async Task<CurrentAcademicYearResponse> GetCurrentAcademicYear()
    {
        var authToken = _claimsHelper.GetAuthToken();

        string url = $"{_apiBaseUrl}SchoolProfile/GetCurrentAcademicYear";

        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string json = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<CurrentAcademicYearResponse>(json);
        }

        return new CurrentAcademicYearResponse();
    }
    public async Task<AcademicYearTermResponse> GetAcademicYearTerms()
    {
        var authToken = _claimsHelper.GetAuthToken();
        
        string url = $"{_apiBaseUrl}AcademicYear/ListAllAcademicTerms";
        
        
        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string json = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<AcademicYearTermResponse>(json);
        }

        return new AcademicYearTermResponse { };
    }
    
    public async Task<BaseApiResponse> CreateAcademicYearTerm(object dto)
    {
        var authToken = _claimsHelper.GetAuthToken();
        
        string url = $"{_apiBaseUrl}AcademicYear/CreateAcademicYearTerm";

        var request = new HttpRequestMessage(HttpMethod.Post, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");
        request.Content = JsonContent.Create(dto);  

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string responseData = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
        }

        return new BaseApiResponse { };
    }
    
    public async Task<BaseApiResponse> UpdateAcademicYearTerm(object dto)
    {
        var authToken = _claimsHelper.GetAuthToken();
        string url = $"{_apiBaseUrl}AcademicYear/UpdateAcademicYearTerm";

        var request = new HttpRequestMessage(HttpMethod.Put, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");
        request.Content = JsonContent.Create(dto);  

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string responseData = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
        }

        return new BaseApiResponse { };
    }
    
    public async Task<BaseApiResponse> DeleteAcademicYearTerm(Guid id)
    {
        var authToken = _claimsHelper.GetAuthToken();
        string url = $"{_apiBaseUrl}AcademicYear/DeleteAcademicYearTerm?id={id}";
        
        using var request = new HttpRequestMessage(HttpMethod.Delete, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");

        using var response = await _httpClient.SendAsync(request);
        var responseData = await response.Content.ReadAsStringAsync();
        
        if (!response.IsSuccessStatusCode)
        {
            throw new HttpRequestException(
                $"AcademicYearTerm deletion failed ({(int)response.StatusCode}): {responseData}");
        }

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? throw new InvalidOperationException(
                   "The AcademicYearTerm Delete API returned an empty or invalid response.");
    }
    public async Task<AcademicYearTermDetailResponse> AcademicYearTermDetails()
    {
        var authToken = _claimsHelper.GetAuthToken();
        
        string url = $"{_apiBaseUrl}AcademicYear/ListAllAcademicTermDetails";
        
        
        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string json = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<AcademicYearTermDetailResponse>(json);
        }

        return new AcademicYearTermDetailResponse { };
    }
    
    public async Task<BaseApiResponse> CreateAcademicYearTermDetail(object dto)
    {
        var authToken = _claimsHelper.GetAuthToken();
        
        string url = $"{_apiBaseUrl}AcademicYear/CreateAcademicYearTermDetail";

        var request = new HttpRequestMessage(HttpMethod.Post, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");
        request.Content = JsonContent.Create(dto);  

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string responseData = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
        }

        return new BaseApiResponse { };
    }
    
    public async Task<BaseApiResponse> UpdateAcademicYearTermDetail(object dto)
    {
        var authToken = _claimsHelper.GetAuthToken();
        string url = $"{_apiBaseUrl}AcademicYear/UpdateAcademicYearTermDetail";

        var request = new HttpRequestMessage(HttpMethod.Put, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");
        request.Content = JsonContent.Create(dto);  

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string responseData = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
        }

        return new BaseApiResponse { };
    }
    
    public async Task<BaseApiResponse> DeleteAcademicYearTermDetail(Guid id)
    {
        var authToken = _claimsHelper.GetAuthToken();
        string url = $"{_apiBaseUrl}AcademicYear/DeleteAcademicYearTermDetail?id={id}";
        using var request = new HttpRequestMessage(HttpMethod.Delete, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");

        using var response = await _httpClient.SendAsync(request);
        var responseData = await response.Content.ReadAsStringAsync();
        
        if (!response.IsSuccessStatusCode)
        {
            throw new HttpRequestException(
                $"AcademicYearTermDetail deletion failed ({(int)response.StatusCode}): {responseData}");
        }

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? throw new InvalidOperationException(
                   "The AcademicYearTermDetail Delete API returned an empty or invalid response.");
    }
    //streams
     public async Task<SmSimpleInputResponse> GetStreams()
    {
        var authToken = _claimsHelper.GetAuthToken();
        
        string url = $"{_apiBaseUrl}ClassesAndStreams/ListAllStreams";
        
        
        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string json = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<SmSimpleInputResponse>(json);
        }

        return new SmSimpleInputResponse { };
    }
    
    public async Task<BaseApiResponse> CreateStream(object dto)
    {
        var authToken = _claimsHelper.GetAuthToken();
        
        string url = $"{_apiBaseUrl}ClassesAndStreams/CreateStream";

        var request = new HttpRequestMessage(HttpMethod.Post, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");
        request.Content = JsonContent.Create(dto);  

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string responseData = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
        }

        return new BaseApiResponse { };
    }

    

    public async Task<BaseApiResponse> UpdateStream(object dto)
    {
        var authToken = _claimsHelper.GetAuthToken();
        string url = $"{_apiBaseUrl}ClassesAndStreams/UpdateStream";

        var request = new HttpRequestMessage(HttpMethod.Put, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");
        request.Content = JsonContent.Create(dto);  

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string responseData = await response.Content.ReadAsStringAsync();

            return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
        }

        return new BaseApiResponse { };
    }
    
    public async Task<BaseApiResponse> DeleteStream(Guid id)
    {
        var authToken = _claimsHelper.GetAuthToken();
        string url = $"{_apiBaseUrl}ClassesAndStreams/DeleteStream?id={id}";
        using var request = new HttpRequestMessage(HttpMethod.Delete, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");

        using var response = await _httpClient.SendAsync(request);
        var responseData = await response.Content.ReadAsStringAsync();
        
        if (!response.IsSuccessStatusCode)
        {
            throw new HttpRequestException(
                $"stream deletion failed ({(int)response.StatusCode}): {responseData}");
        }

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? throw new InvalidOperationException(
                   "The stream Delete API returned an empty or invalid response.");
    }
    //classes
    // Classes
public async Task<SmSimpleInputResponse> GetClasses()
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}ClassesAndStreams/ListAllClasses";

    var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string json = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<SmSimpleInputResponse>(json);
    }

    return new SmSimpleInputResponse { };
}

public async Task<BaseApiResponse> CreateClass(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}ClassesAndStreams/CreateClass";

    var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateClass(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}ClassesAndStreams/UpdateClass";

    var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteClass(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}ClassesAndStreams/DeleteClass?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);

    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Class deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The class Delete API returned an empty or invalid response.");
}

// Level Classes
public async Task<LevelResponse> GetLevels()
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}LevelAndClass/ListAllLevels";

    var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string json = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<LevelResponse>(json);
    }

    return new LevelResponse { };
}

public async Task<BaseApiResponse> CreateLevel(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}LevelAndClass/CreateLevel";

    var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateLevel(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}LevelAndClass/UpdateLevel";

    var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteLevel(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}LevelAndClass/DeleteLevel?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);

    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Level class deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The level class Delete API returned an empty or invalid response.");
}
    
public async Task<LevelClassResponse> GetLevelClasses()
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}LevelAndClass/ListAllLevelClasses";

    var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string json = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<LevelClassResponse>(json);
    }

    return new LevelClassResponse { };
}

public async Task<BaseApiResponse> CreateLevelClass(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}LevelAndClass/CreateLevelClass";

    var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateLevelClass(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}LevelAndClass/UpdateLevelClass";

    var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData);
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteLevelClass(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}LevelAndClass/DeleteLevelClass?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);

    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Level class deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The level class Delete API returned an empty or invalid response.");
}

// DisciplinaryAction
public async Task<DisciplinaryActionResponse> GetDisciplinaryActions()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}DisciplinaryAction/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"DisciplinaryAction retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<DisciplinaryActionResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The DisciplinaryAction GetAll API returned an empty or invalid response.");
}
public async Task<BaseApiResponse> CreateDisciplinaryAction(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}DisciplinaryAction/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> UpdateDisciplinaryAction(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}DisciplinaryAction/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> DeleteDisciplinaryAction(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}DisciplinaryAction/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"DisciplinaryAction deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The DisciplinaryAction Delete API returned an empty or invalid response.");
}

// StudentDisciplinaryAction
public async Task<StudentDisciplinaryActionResponse> GetStDisciplinaryActions()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}DisciplinaryAction/ListAllActions";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentDisciplinaryAction retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentDisciplinaryActionResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentDisciplinaryAction GetAll API returned an empty or invalid response.");
}
public async Task<BaseApiResponse> CreateStDisciplinaryAction(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}DisciplinaryAction/CreateStudentDiscAction";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> UpdateStDisciplinaryAction(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}DisciplinaryAction/UpdateStudentDiscAction";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> DeleteStDisciplinaryAction(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}DisciplinaryAction/DeleteStudentDiscAction?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentDisciplinaryAction deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentDisciplinaryAction Delete API returned an empty or invalid response.");
}

// Offence
public async Task<SmSimpleInputResponse> GetOffences()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Offence/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Offence retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Offence GetAll API returned an empty or invalid response.");
}
public async Task<BaseApiResponse> CreateOffence(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Offence/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> UpdateOffence(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Offence/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> DeleteOffence(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Offence/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Offence deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Offence Delete API returned an empty or invalid response.");
}


// PerformanceArea
public async Task<SmSimpleInputResponse> GetPerformanceAreas()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PerformanceArea retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The PerformanceArea GetAll API returned an empty or invalid response.");
}
public async Task<BaseApiResponse> CreatePerformanceArea(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> UpdatePerformanceArea(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> DeletePerformanceArea(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PerformanceArea deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The PerformanceArea Delete API returned an empty or invalid response.");
}

// PerformanceSkill
public async Task<PerformanceSkillResponse> GetPerformanceSkills()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/ListAllSkills";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PerformanceSkill retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<PerformanceSkillResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The PerformanceSkill GetAll API returned an empty or invalid response.");
}
public async Task<BaseApiResponse> CreatePerformanceSkill(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/CreateSkill";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> UpdatePerformanceSkill(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/UpdateSkill";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> DeletePerformanceSkill(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/DeleteSkill?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PerformanceSkill deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The PerformanceSkill Delete API returned an empty or invalid response.");
}

// StudentPerformanceSkill
public async Task<StudentPerformanceSkillResponse> GetStPerformanceSkills()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/ListAllStudentPerformanceSkills";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentPerformanceSkill retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentPerformanceSkillResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentPerformanceSkill GetAll API returned an empty or invalid response.");
}
public async Task<BaseApiResponse> CreateStPerformanceSkill(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/CreateStudentPerformanceSkill";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> UpdateStPerformanceSkill(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/UpdateStudentPerformanceSkill";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> DeleteStPerformanceSkill(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PerformanceArea/DeleteStudentPerformanceSkill?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentPerformanceSkill deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentPerformanceSkill Delete API returned an empty or invalid response.");
}

// Result
public async Task<ClassAssignmentResponse> GetResults()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Assignment/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Result retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<ClassAssignmentResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Result GetAll API returned an empty or invalid response.");
}
public async Task<BaseApiResponse> CreateResult(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Assignment/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> UpdateResult(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Assignment/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> DeleteResult(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Assignment/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Result deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Result Delete API returned an empty or invalid response.");
}

// ResultPeriod
public async Task<ResultPeriodResponse> GetResultPeriods()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Assignment/ListAllPeriods";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ResultPeriod retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<ResultPeriodResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ResultPeriod GetAll API returned an empty or invalid response.");
}
public async Task<BaseApiResponse> CreateResultPeriod(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Assignment/CreatePeriod";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> UpdateResultPeriod(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Assignment/UpdatePeriod";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}
public async Task<BaseApiResponse> DeleteResultPeriod(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Assignment/DeletePeriod?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ResultPeriod deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ResultPeriod Delete API returned an empty or invalid response.");
}

// AssignedSubject
public async Task<AssignedSubjectResponse> GetAssignedSubjects()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AssignSubject/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"AssignedSubject retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<AssignedSubjectResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The AssignedSubject GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateAssignedSubject(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AssignSubject/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateAssignedSubject(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AssignSubject/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteAssignedSubject(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AssignSubject/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"AssignedSubject deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The AssignedSubject Delete API returned an empty or invalid response.");
}

// AwardAndPrize
public async Task<SmSimpleInputResponse> GetAwardTypes()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/ListAllAwards";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"AwardTypes retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The AwardAndPrize GetAwardTypes API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateAwardType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/CreateAwardType";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateAwardType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/UpdateAwardType";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteAwardType(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/DeleteAwardType?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"AwardType deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The AwardAndPrize DeleteAwardType API returned an empty or invalid response.");
}

public async Task<SmSimpleInputResponse> GetPrizeTypes()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/ListAllPrizes";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PrizeTypes retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The AwardAndPrize GetPrizeTypes API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreatePrizeType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/CreatePrizeType";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdatePrizeType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/UpdatePrizeType";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeletePrizeType(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/DeletePrizeType?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PrizeType deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The AwardAndPrize DeletePrizeType API returned an empty or invalid response.");
}

public async Task<PrizeAwardedResponse> GetPrizeAwards()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/ListAllPrizeAwards";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PrizeAwards retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<PrizeAwardedResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The AwardAndPrize GetPrizeAwards API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreatePrizeAward(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/CreatePrizeAward";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdatePrizeAward(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/UpdatePrizeAward";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeletePrizeAward(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}AwardAndPrize/DeletePrizeAward?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PrizeAward deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The AwardAndPrize DeletePrizeAward API returned an empty or invalid response.");
}

// BehavioralAssessment
public async Task<BehavioralAssessmentResponse> GetBehavioralAssessments()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}BehavioralAssessment/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"BehavioralAssessment retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BehavioralAssessmentResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The BehavioralAssessment GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateBehavioralAssessment(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}BehavioralAssessment/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateBehavioralAssessment(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}BehavioralAssessment/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteBehavioralAssessment(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}BehavioralAssessment/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"BehavioralAssessment deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The BehavioralAssessment Delete API returned an empty or invalid response.");
}

// BillFooter
public async Task<BillFooterResponse> GetBillFooters()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}BillFooter/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"BillFooter retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BillFooterResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The BillFooter GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateBillFooter(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}BillFooter/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateBillFooter(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}BillFooter/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteBillFooter(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}BillFooter/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"BillFooter deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The BillFooter Delete API returned an empty or invalid response.");
}

// CategoryPercentage
public async Task<CategoryPercentageResponse> GetCategoryPercentages()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}CategoryPercentage/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"CategoryPercentage retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<CategoryPercentageResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The CategoryPercentage GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateCategoryPercentage(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}CategoryPercentage/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateCategoryPercentage(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}CategoryPercentage/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteCategoryPercentage(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}CategoryPercentage/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"CategoryPercentage deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The CategoryPercentage Delete API returned an empty or invalid response.");
}

// Certificate
public async Task<SmSimpleInputResponse> GetCertificates()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Certificate/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Certificate retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Certificate GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateCertificate(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Certificate/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateCertificate(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Certificate/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteCertificate(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Certificate/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Certificate deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Certificate Delete API returned an empty or invalid response.");
}

// ChangeStudentStatus
public async Task<BaseApiResponse> CreateStudentStatus(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ChangeStudentStatus/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStudentStatus(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ChangeStudentStatus/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

// Attendance
public async Task<AttendanceResponse> GetAttendances()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Attendance/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Attendance retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<AttendanceResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Attendance GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateAttendance(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Attendance/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateAttendance(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Attendance/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteAttendance(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Attendance/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Attendance deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Attendance Delete API returned an empty or invalid response.");
}

public async Task<CumulativeAttendanceResponse> GetCumulativeAttendances()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Attendance/ListAllCumulativeAttendance";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Cumulative attendance retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<CumulativeAttendanceResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Attendance GetCumulativeAttendances API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateCumulativeAttendance(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Attendance/CreateAttendance";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateCumulativeAttendance(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Attendance/UpdateAttendance";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteCumulativeAttendance(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Attendance/DeleteAttendance?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Cumulative attendance deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Attendance DeleteCumulativeAttendance API returned an empty or invalid response.");
}

// ClassLevelPercentage
public async Task<ClassLevelPercentageResponse> GetClassLevelPercentages()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ClassLevelPercentage/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ClassLevelPercentage retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<ClassLevelPercentageResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ClassLevelPercentage GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateClassLevelPercentage(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ClassLevelPercentage/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateClassLevelPercentage(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ClassLevelPercentage/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteClassLevelPercentage(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ClassLevelPercentage/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ClassLevelPercentage deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ClassLevelPercentage Delete API returned an empty or invalid response.");
}

// ClassPromotion
public async Task<ClassPromotionResponse> GetClassPromotions()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ClassPromotion/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ClassPromotion retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<ClassPromotionResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ClassPromotion GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateClassPromotion(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ClassPromotion/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateClassPromotion(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ClassPromotion/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

// ClassRoom
public async Task<SmSimpleInputResponse> GetClassRooms()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ClassRoom/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ClassRoom retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ClassRoom GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateClassRoom(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ClassRoom/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateClassRoom(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ClassRoom/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteClassRoom(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ClassRoom/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ClassRoom deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ClassRoom Delete API returned an empty or invalid response.");
}

// SmCreditMemo
public async Task<SchCreditMemoResponse> GetSchCreditMemos()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SmCreditMemo/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SmCreditMemo retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SchCreditMemoResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SmCreditMemo GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateSchCreditMemo(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SmCreditMemo/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateSchCreditMemo(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SmCreditMemo/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> CancelSchCreditMemo(List<Guid> memoIds)
{
    var authToken = _claimsHelper.GetAuthToken();
    var url = $"{_apiBaseUrl}SmCreditMemo/CancelMemos";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(memoIds);

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"School credit memo cancellation failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SmCreditMemo Cancel API returned an empty or invalid response.");
}


// Excursion
public async Task<ExcursionResponse> GetExcursions()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Excursion/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Excursion retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<ExcursionResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Excursion GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateExcursion(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Excursion/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateExcursion(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Excursion/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteExcursion(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Excursion/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Excursion deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Excursion Delete API returned an empty or invalid response.");
}

// FeesDescription
public async Task<FeesDescriptionResponse> GetFeesDescriptions()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeesDescription/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"FeesDescription retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<FeesDescriptionResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The FeesDescription GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateFeesDescription(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeesDescription/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateFeesDescription(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeesDescription/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteFeesDescription(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeesDescription/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"FeesDescription deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The FeesDescription Delete API returned an empty or invalid response.");
}

// FeeSetUp
public async Task<FeeSetUpResponse> GetFees()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/ListAllFees";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Fees retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<FeeSetUpResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The FeeSetUp GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateFee(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/CreateFee";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateFee(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/UpdateFee";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteFee(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/DeleteFee?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Fee deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The FeeSetUp Delete API returned an empty or invalid response.");
}

public async Task<SmSimpleInputResponse> GetBoardingItems()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/ListAllBoardingItems";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"BoardingItems retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The FeeSetUp GetBoardingItems API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateBoardingItem(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/CreateBoardingItem";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateBoardingItem(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/UpdateBoardingItem";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteBoardingItem(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/DeleteBoardingItem?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"BoardingItem deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The FeeSetUp DeleteBoardingItem API returned an empty or invalid response.");
}

public async Task<BoardingFeeResponse> GetBoardingFees()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/ListAllBoardingFees";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"BoardingFees retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BoardingFeeResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The FeeSetUp GetBoardingFees API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateBoardingFee(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/CreateBoardingFee";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateBoardingFee(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/UpdateBoardingFee";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteBoardingFee(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}FeeSetUp/DeleteBoardingFee?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"BoardingFee deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The FeeSetUp DeleteBoardingFee API returned an empty or invalid response.");
}

// Health
public async Task<SmSimpleInputResponse> GetHealths()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Health/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Health retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Health GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateHealth(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Health/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateHealth(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Health/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteHealth(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Health/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Health deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Health Delete API returned an empty or invalid response.");
}

// Hostel
public async Task<HostelResponse> GetHostels()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Hostel/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Hostel retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<HostelResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Hostel GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateHostel(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Hostel/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateHostel(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Hostel/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteHostel(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Hostel/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Hostel deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Hostel Delete API returned an empty or invalid response.");
}

// House
public async Task<SmSimpleInputResponse> GetHouses()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}House/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"House retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The House GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateHouse(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}House/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateHouse(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}House/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteHouse(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}House/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"House deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The House Delete API returned an empty or invalid response.");
}

// Location
public async Task<SmSimpleInputResponse> GetLocations()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Location/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Location retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Location GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateLocation(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Location/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateLocation(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Location/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteLocation(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Location/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Location deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Location Delete API returned an empty or invalid response.");
}

// MidTermAssessment
public async Task<AssessmentRemarkHeaderResponse> GetAssessmentRemarkHeaders()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}MidTermAssessment/ListAllAssessmentHeaders";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"AssessmentRemarkHeaders retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<AssessmentRemarkHeaderResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The MidTermAssessment GetAssessmentRemarkHeaders API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateAssessmentRemarkHeader(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}MidTermAssessment/CreateHeader";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateAssessmentRemarkHeader(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}MidTermAssessment/UpdateHeader";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteAssessmentRemarkHeader(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}MidTermAssessment/DeleteHeader?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"AssessmentRemarkHeader deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The MidTermAssessment DeleteAssessmentRemarkHeader API returned an empty or invalid response.");
}

public async Task<MidTermAssessmentResponse> GetMidTermAssessments()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}MidTermAssessment/ListAllMidTermAssessments";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"MidTermAssessment retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<MidTermAssessmentResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The MidTermAssessment GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateMidTermAssessment(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}MidTermAssessment/CreateMidTermAssessment";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateMidTermAssessment(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}MidTermAssessment/UpdateMidTermAssessment";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteMidTermAssessment(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}MidTermAssessment/DeleteMidTermAssessment?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"MidTermAssessment deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The MidTermAssessment Delete API returned an empty or invalid response.");
}

// SmOpeningBalance
public async Task<StudentOpeningBalanceResponse> GetSmOpeningBalances()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SmOpeningBalance/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SmOpeningBalance retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentOpeningBalanceResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SmOpeningBalance GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateSmOpeningBalance(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SmOpeningBalance/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateSmOpeningBalance(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SmOpeningBalance/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteSmOpeningBalance(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SmOpeningBalance/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SmOpeningBalance deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SmOpeningBalance Delete API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> PostSmOpeningBalance(List<Guid> balanceIds)
{
    var authToken = _claimsHelper.GetAuthToken();
    var url = $"{_apiBaseUrl}SmOpeningBalance/PostBalances";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(balanceIds);

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Opening balance posting failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SmOpeningBalance Post API returned an empty or invalid response.");
}

// ParentProfession
public async Task<SmSimpleInputResponse> GetParentProfessions()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ParentProfession/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ParentProfession retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ParentProfession GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateParentProfession(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ParentProfession/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateParentProfession(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ParentProfession/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteParentProfession(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ParentProfession/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ParentProfession deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ParentProfession Delete API returned an empty or invalid response.");
}

// SmPayment
public async Task<SchPaymentResponse> GetSchPayments()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SmPayment/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SmPayment retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SchPaymentResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SmPayment GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateSchPayment(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SmPayment/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateSchPayment(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SmPayment/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> ProcessSchPayments(List<Guid> paymentIds)
{
    var authToken = _claimsHelper.GetAuthToken();
    var url = $"{_apiBaseUrl}SmPayment/ProcessPayments";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(paymentIds);

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"School payment processing failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SmPayment Process API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CancelSchPayments(List<Guid> paymentIds)
{
    var authToken = _claimsHelper.GetAuthToken();
    var url = $"{_apiBaseUrl}SmPayment/CancelPayments";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(paymentIds);

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"School payment cancellation failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SmPayment Cancel API returned an empty or invalid response.");
}

// PostToGl
public async Task<BaseApiResponse> PostBills(List<Guid> billIds)
{
    var authToken = _claimsHelper.GetAuthToken();
    var url = $"{_apiBaseUrl}PostToGl/PostBills";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(billIds);

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Bill posting failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The PostToGl PostBills API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> PostSchPayments(List<Guid> billIds)
{
    var authToken = _claimsHelper.GetAuthToken();
    var url = $"{_apiBaseUrl}PostToGl/PostPayments";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(billIds);

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"School payment posting failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The PostToGl PostSchPayments API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> PostSchCreditMemos(List<Guid> memoIds)
{
    var authToken = _claimsHelper.GetAuthToken();
    var url = $"{_apiBaseUrl}PostToGl/PostCreditMemos";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(memoIds);

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"School credit memo posting failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The PostToGl PostSchCreditMemos API returned an empty or invalid response.");
}

// ProcessBill
public async Task<BillResponse> GetBills()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ProcessBill/ListAllBills";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ProcessBill retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BillResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ProcessBill GetAll API returned an empty or invalid response.");
}
public async Task<StudentBillInfoResponse> GetStudentBills()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ProcessBill/ListAllStudentBills";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Bill retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentBillInfoResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Bill GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateBill(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ProcessBill/CreateBill";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateBill(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}ProcessBill/UpdateBill";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}


public async Task<BaseApiResponse> CancelStudentBills(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    var url = $"{_apiBaseUrl}ProcessBill/CancelBillsForStudents";

    // Serialize safely whether dto is JsonElement, JObject, or POCO
    var jsonPayload = dto is System.Text.Json.JsonElement je
        ? je.GetRawText()
        : JsonConvert.SerializeObject(dto);

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = new StringContent(jsonPayload, System.Text.Encoding.UTF8, "application/json");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Student bill cancellation failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ProcessBill CancelStudentBills API returned an empty or invalid response.");
}

/*public async Task<BaseApiResponse> CancelStudentBills(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    var url = $"{_apiBaseUrl}ProcessBill/CancelBillsForStudents";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Student bill cancellation failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The ProcessBill CancelStudentBills API returned an empty or invalid response.");
}*/


// PtaExecutive
public async Task<PtaExecutiveResponse> GetPtaExecutives()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PtaExecutive/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PtaExecutive retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<PtaExecutiveResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The PtaExecutive GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreatePtaExecutive(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PtaExecutive/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdatePtaExecutive(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PtaExecutive/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeletePtaExecutive(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PtaExecutive/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PtaExecutive deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The PtaExecutive Delete API returned an empty or invalid response.");
}

// PtaPosition
public async Task<SmSimpleInputResponse> GetPtaPositions()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PtaPosition/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PtaPosition retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The PtaPosition GetAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreatePtaPosition(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PtaPosition/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdatePtaPosition(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PtaPosition/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeletePtaPosition(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}PtaPosition/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PtaPosition deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The PtaPosition Delete API returned an empty or invalid response.");
}


// RegisterClass
public async Task<RegisteredClassResponse> GetRegisteredClasses()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}RegisterClass/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"RegisteredClasses retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<RegisteredClassResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The RegisterClass ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateRegisteredClass(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}RegisterClass/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateRegisteredClass(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}RegisterClass/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteRegisteredClass(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}RegisterClass/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"RegisteredClass deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The RegisterClass Delete API returned an empty or invalid response.");
}

// RemarkByTeacher
public async Task<RemarksByTeacherResponse> GetRemarksByTeachers()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}RemarkByTeacher/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"RemarksByTeachers retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<RemarksByTeacherResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The RemarkByTeacher ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateRemarksByTeacher(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}RemarkByTeacher/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateRemarksByTeacher(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}RemarkByTeacher/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

// SchGlAccounts
public async Task<SchBillAccountResponse> GetSchBillAccounts()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/ListBillAccounts";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SchBillAccounts retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SchBillAccountResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SchGlAccounts ListAllSchBillAccounts API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateSchBillAccount(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/CreateBillAccount";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateSchBillAccount(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/UpdateBillAccount";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteSchBillAccount(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/DeleteBillAccount?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SchBillAccount deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SchGlAccounts DeleteSchBillAccount API returned an empty or invalid response.");
}

public async Task<SchPaymentAccountResponse> GetSchPaymentAccounts()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/ListPaymentAccounts";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SchPaymentAccounts retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SchPaymentAccountResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SchGlAccounts ListAllSchPaymentAccounts API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateSchPaymentAccount(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/CreatePaymentAccount";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateSchPaymentAccount(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/UpdatePaymentAccount";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteSchPaymentAccount(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/DeletePaymentAccount?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SchPaymentAccount deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SchGlAccounts DeleteSchPaymentAccount API returned an empty or invalid response.");
}

public async Task<SchCreditMemoAccountResponse> GetSchCreditMemoAccounts()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/ListCreditMemoAccounts";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SchCreditMemoAccounts retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SchCreditMemoAccountResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SchGlAccounts ListAllSchCreditMemoAccounts API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateSchCreditMemoAccount(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/CreateCreditMemoAccount";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateSchCreditMemoAccount(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/UpdateCreditMemoAccount";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteSchCreditMemoAccount(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchGlAccounts/DeleteCreditMemoAccount?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SchCreditMemoAccount deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SchGlAccounts DeleteSchCreditMemoAccount API returned an empty or invalid response.");
}

// SchoolGroup
public async Task<SchoolGroupResponse> GetSchoolGroups()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchoolGroup/ListAllGroups";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SchoolGroups retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SchoolGroupResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SchoolGroup ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateSchoolGroup(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchoolGroup/CreateGroup";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateSchoolGroup(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchoolGroup/UpdateGroup";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteSchoolGroup(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchoolGroup/DeleteGroup?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SchoolGroup deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SchoolGroup Delete API returned an empty or invalid response.");
}

// SchoolProfile
public async Task<SchoolProfileResponse> GetSchoolProfile()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchoolProfile/GetProfile";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SchoolProfile retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SchoolProfileResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SchoolProfile ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateSchoolProfile(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchoolProfile/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateSchoolProfile(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SchoolProfile/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

// StaffBio
public async Task<StaffBioResponse> GetStaffBios()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffBio/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffBios retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StaffBioResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffBio ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStaffBio(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffBio/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStaffBio(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffBio/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStaffBio(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffBio/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffBio deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffBio Delete API returned an empty or invalid response.");
}

// StaffDesignation
public async Task<SmSimpleInputResponse> GetStaffDesignations()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffDesignation/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffDesignations retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffDesignation ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStaffDesignation(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffDesignation/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStaffDesignation(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffDesignation/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStaffDesignation(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffDesignation/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffDesignation deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffDesignation Delete API returned an empty or invalid response.");
}

// StaffGrade
public async Task<SmSimpleInputResponse> GetStaffGrades()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffGrade/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffGrades retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffGrade ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStaffGrade(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffGrade/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStaffGrade(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffGrade/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStaffGrade(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffGrade/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffGrade deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffGrade Delete API returned an empty or invalid response.");
}

// StaffPastEmployment
public async Task<StaffPastEmploymentResponse> GetStaffPastEmployments()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffPastEmployment/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffPastEmployments retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StaffPastEmploymentResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffPastEmployment ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStaffPastEmployment(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffPastEmployment/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStaffPastEmployment(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffPastEmployment/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStaffPastEmployment(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffPastEmployment/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffPastEmployment deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffPastEmployment Delete API returned an empty or invalid response.");
}

// StaffPastPosition
public async Task<StaffPastPositionResponse> GetStaffPastPositions()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffPastPosition/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffPastPositions retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StaffPastPositionResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffPastPosition ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStaffPastPosition(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffPastPosition/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStaffPastPosition(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffPastPosition/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStaffPastPosition(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffPastPosition/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffPastPosition deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffPastPosition Delete API returned an empty or invalid response.");
}

// StaffQualification
public async Task<StaffQualificationResponse> GetStaffQualifications()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffQualification/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffQualifications retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StaffQualificationResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffQualification ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStaffQualification(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffQualification/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStaffQualification(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffQualification/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStaffQualification(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffQualification/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffQualification deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffQualification Delete API returned an empty or invalid response.");
}

// StaffRelationship
public async Task<StaffRelationshipResponse> GetStaffRelationships()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffRelationship/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffRelationships retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StaffRelationshipResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffRelationship ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStaffRelationship(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffRelationship/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStaffRelationship(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffRelationship/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStaffRelationship(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StaffRelationship/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StaffRelationship deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StaffRelationship Delete API returned an empty or invalid response.");
}

// StContactRelationship
public async Task<StContactRelationshipResponse> GetStContactRelationships()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StContactRelationship/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StContactRelationships retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StContactRelationshipResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StContactRelationship ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStContactRelationship(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StContactRelationship/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStContactRelationship(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StContactRelationship/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStContactRelationship(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StContactRelationship/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StContactRelationship deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StContactRelationship Delete API returned an empty or invalid response.");
}

// StudentAllergy
public async Task<SmSimpleInputResponse> GetAllergyTypes()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentAllergy/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"AllergyTypes retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentAllergy ListAllAllergyTypes API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateAllergyType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentAllergy/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateAllergyType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentAllergy/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteAllergyType(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentAllergy/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"AllergyType deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentAllergy DeleteAllergyType API returned an empty or invalid response.");
}

public async Task<StudentAllergyResponse> GetStudentAllergies(Guid studentId)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentAllergy/ListByStudentId?studentId={studentId}";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentAllergies retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentAllergyResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentAllergy ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStudentAllergy(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentAllergy/CreateStudentAllergy";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStudentAllergy(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentAllergy/UpdateStudentAllergy";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStudentAllergy(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentAllergy/DeleteStudentAllergy?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentAllergy deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentAllergy Delete API returned an empty or invalid response.");
}

// StudentBio
public async Task<StudentInfoResponse> GetStudentBios()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentBio/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentBios retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentInfoResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentBio ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStudentBio(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentBio/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStudentBio(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentBio/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStudentBio(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentBio/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentBio deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentBio Delete API returned an empty or invalid response.");
}

// StudentDisability
public async Task<SmSimpleInputResponse> GetDisabilityTypes()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentDisability/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"DisabilityTypes retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentDisability ListAllDisabilityTypes API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateDisabilityType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentDisability/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateDisabilityType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentDisability/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteDisabilityType(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentDisability/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"DisabilityType deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentDisability DeleteDisabilityType API returned an empty or invalid response.");
}

public async Task<StudentDisabilityResponse> GetStudentDisabilities(Guid studentId)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentDisability/ListByStudentId?studentId={studentId}";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentDisabilities retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentDisabilityResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentDisability ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStudentDisability(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentDisability/CreateForStudent";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStudentDisability(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentDisability/UpdateForStudent";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStudentDisability(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentDisability/DeleteForStudent?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentDisability deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentDisability Delete API returned an empty or invalid response.");
}

// StudentImmunization
public async Task<SmSimpleInputResponse> GetImmunizationTypes()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentImmunization/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ImmunizationTypes retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentImmunization ListAllImmunizationTypes API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateImmunizationType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentImmunization/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateImmunizationType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentImmunization/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteImmunizationType(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentImmunization/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"ImmunizationType deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentImmunization DeleteImmunizationType API returned an empty or invalid response.");
}

public async Task<StudentImmunizationResponse> GetStudentImmunizations(Guid studentId)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentImmunization/ListAllForStudent?studentId={studentId}";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentImmunizations retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentImmunizationResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentImmunization ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStudentImmunization(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentImmunization/CreateForStudent";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStudentImmunization(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentImmunization/UpdateForStudent";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStudentImmunization(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentImmunization/DeleteForStudent?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentImmunization deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentImmunization Delete API returned an empty or invalid response.");
}

// StudentMedical
public async Task<StudentMedicalResponse> GetStudentMedicals(Guid studentId)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentMedical/ListByStudentId?studentId={studentId}";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentMedicals retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentMedicalResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentMedical ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStudentMedical(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentMedical/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStudentMedical(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentMedical/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStudentMedical(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentMedical/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentMedical deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentMedical Delete API returned an empty or invalid response.");
}

// StudentPosition
public async Task<SmSimpleInputResponse> GetPositionTypes()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPosition/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PositionTypes retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SmSimpleInputResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentPosition ListAllPositionTypes API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreatePositionType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPosition/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdatePositionType(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPosition/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeletePositionType(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPosition/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PositionType deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentPosition DeletePositionType API returned an empty or invalid response.");
}

public async Task<StudentPositionResponse> GetStudentPositions(Guid studentId)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPosition/ListByStudentId?studentId={studentId}";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentPositions retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentPositionResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentPosition ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStudentPosition(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPosition/CreateForStudent";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStudentPosition(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPosition/UpdateForStudent";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteStudentPosition(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPosition/DeleteForStudent?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentPosition deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentPosition Delete API returned an empty or invalid response.");
}

public async Task<StudentPositionResponse> GetStudentPositions()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPosition/GetAllStudentPositions";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentPositions retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentPositionResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentPosition ListAll API returned an empty or invalid response.");
}

// StudentPromotion
public async Task<StudentPromotionResponse> GetStudentPromotions()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPromotion/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"StudentPromotions retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<StudentPromotionResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentPromotion ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateStudentPromotion(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPromotion/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateStudentPromotion(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPromotion/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<PreClassStudentPromotionResponse> GetPreClassStudentPromotions()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPromotion/ListAllPreClass";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"PreClassStudentPromotions retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<PreClassStudentPromotionResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The StudentPromotion ListAllPreClassStudentPromotions API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreatePreClassStudentPromotion(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPromotion/CreatePreClass";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdatePreClassStudentPromotion(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}StudentPromotion/UpdatePreClass";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

// SubjectRemark
public async Task<SubjectRemarkResponse> GetSubjectRemarks()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SubjectRemark/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SubjectRemarks retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SubjectRemarkResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SubjectRemark ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateSubjectRemark(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SubjectRemark/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateSubjectRemark(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SubjectRemark/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteSubjectRemark(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SubjectRemark/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SubjectRemark deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SubjectRemark Delete API returned an empty or invalid response.");
}

// Subject
public async Task<SubjectResponse> GetSubjects()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Subject/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Subjects retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SubjectResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Subject ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateSubject(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Subject/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateSubject(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Subject/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteSubject(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}Subject/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"Subject deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The Subject Delete API returned an empty or invalid response.");
}

// SupplementaryItem
public async Task<SupplementaryItemResponse> GetSupplementaryItems()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SupplementaryItem/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SupplementaryItems retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<SupplementaryItemResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SupplementaryItem ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateSupplementaryItem(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SupplementaryItem/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateSupplementaryItem(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SupplementaryItem/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteSupplementaryItem(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}SupplementaryItem/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"SupplementaryItem deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The SupplementaryItem Delete API returned an empty or invalid response.");
}

// TeacherClass
public async Task<TeacherClassResponse> GetTeacherClasses()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TeacherClass/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"TeacherClasses retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<TeacherClassResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The TeacherClass ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreatTeacherClass(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TeacherClass/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateTeacherClass(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TeacherClass/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteTeacherClass(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TeacherClass/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"TeacherClass deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The TeacherClass Delete API returned an empty or invalid response.");
}

// TeacherSubject
public async Task<TeacherSubjectResponse> GetTeacherSubjects()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TeacherSubject/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"TeacherSubjects retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<TeacherSubjectResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The TeacherSubject ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateTeacherSubject(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TeacherSubject/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateTeacherSubject(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TeacherSubject/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteTeacherSubject(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TeacherSubject/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"TeacherSubject deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The TeacherSubject Delete API returned an empty or invalid response.");
}

// TimeTable
public async Task<TimeTableResponse> GetTimeTables()
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TimeTable/ListAll";

    using var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"TimeTables retrieval failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<TimeTableResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The TimeTable ListAll API returned an empty or invalid response.");
}

public async Task<BaseApiResponse> CreateTimeTable(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TimeTable/Create";

    using var request = new HttpRequestMessage(HttpMethod.Post, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> UpdateTimeTable(object dto)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TimeTable/Update";

    using var request = new HttpRequestMessage(HttpMethod.Put, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");
    request.Content = JsonContent.Create(dto);

    using var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string responseData = await response.Content.ReadAsStringAsync();

        return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
               ?? new BaseApiResponse { };
    }

    return new BaseApiResponse { };
}

public async Task<BaseApiResponse> DeleteTimeTable(Guid id)
{
    var authToken = _claimsHelper.GetAuthToken();
    string url = $"{_apiBaseUrl}TimeTable/Delete?id={id}";

    using var request = new HttpRequestMessage(HttpMethod.Delete, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    using var response = await _httpClient.SendAsync(request);
    var responseData = await response.Content.ReadAsStringAsync();

    if (!response.IsSuccessStatusCode)
    {
        throw new HttpRequestException(
            $"TimeTable deletion failed ({(int)response.StatusCode}): {responseData}");
    }

    return JsonConvert.DeserializeObject<BaseApiResponse>(responseData)
           ?? throw new InvalidOperationException(
               "The TimeTable Delete API returned an empty or invalid response.");
}

//reports
    public async Task<SmReportHeaderResponse> GetReportHeader(string title)
    {
        var authToken = _claimsHelper.GetAuthToken();

        string url = $"{_apiBaseUrl}SmReport/GetReportHeader?title={Uri.EscapeDataString(title)}";

        var request = new HttpRequestMessage(HttpMethod.Get, url);
        request.Headers.Add("Authorization", $"Bearer {authToken}");

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string json = await response.Content.ReadAsStringAsync();
            return JsonConvert.DeserializeObject<SmReportHeaderResponse>(json)
                   ?? new SmReportHeaderResponse();
        }

        return new SmReportHeaderResponse();
    }
    private async Task<T> GetAsync<T>(string relativeUrl) where T : new()
    {
        var authToken = _claimsHelper.GetAuthToken();

        var request = new HttpRequestMessage(HttpMethod.Get, $"{_apiBaseUrl}{relativeUrl}");
        request.Headers.Add("Authorization", $"Bearer {authToken}");

        var response = await _httpClient.SendAsync(request);

        if (response.IsSuccessStatusCode)
        {
            string json = await response.Content.ReadAsStringAsync();
            return JsonConvert.DeserializeObject<T>(json) ?? new T();
        }

        return new T();
    }

    public Task<ClassAssignmentResponse> GetCanceledAssignments(Guid academicYearId, Guid termId)
        => GetAsync<ClassAssignmentResponse>($"SmReport/GetCanceledAssignments?academicYearId={academicYearId}&termId={termId}");

    public Task<ApGlTransactionResponse> GetGlTransaction(DateTime startDate, DateTime endDate, bool isMultiCurrency)
        => GetAsync<ApGlTransactionResponse>($"SmReport/GetGlTransaction?startDate={startDate:yyyy-MM-dd}&endDate={endDate:yyyy-MM-dd}&isMultiCurrency={(isMultiCurrency ? "true" : "false")}");

    public Task<StudentStatementResponse> StudentStatement(Guid studentId, DateTime startDate, DateTime endDate)
        => GetAsync<StudentStatementResponse>($"SmReport/StudentStatement?studentId={studentId}&startDate={startDate:yyyy-MM-dd}&endDate={endDate:yyyy-MM-dd}");

    public Task<StudentBalanceResponse> StudentBalance(Guid studentId, DateTime startDate)
        => GetAsync<StudentBalanceResponse>($"SmReport/StudentBalance?studentId={studentId}&startDate={startDate:yyyy-MM-dd}");

    public Task<ClassBalanceResponse> ClassStudentsBalance(Guid classId, DateTime startDate)
        => GetAsync<ClassBalanceResponse>($"SmReport/ClassStudentsBalance?classId={classId}&startDate={startDate:yyyy-MM-dd}");

    public Task<ClassBillResponse> GetBillByClass(Guid classId, Guid academicYearId, Guid termId, int billTypeId, Guid feeItemId)
        => GetAsync<ClassBillResponse>($"SmReport/GetBillByClass?classId={classId}&academicYearId={academicYearId}&termId={termId}&billTypeId={billTypeId}&feeItemId={feeItemId}");

    /*public Task<StudentPaymentReceiptResponse> GetPaymentReceipts(Guid paymentId, Guid studentId)
        => GetAsync<StudentPaymentReceiptResponse>($"SmReport/GetPaymentReceipts?paymentId={paymentId}&studentId={studentId}");*/
public async Task<StudentPaymentReceiptResponse> GetPaymentReceipts(Guid paymentId, Guid studentId)
{
    var authToken = _claimsHelper.GetAuthToken();

    string url = $"{_apiBaseUrl}SmReport/GetPaymentReceipts" +
                 $"?paymentId={paymentId}" +
                 $"&studentId={studentId}";

    var request = new HttpRequestMessage(HttpMethod.Get, url);
    request.Headers.Add("Authorization", $"Bearer {authToken}");

    var response = await _httpClient.SendAsync(request);

    if (response.IsSuccessStatusCode)
    {
        string json = await response.Content.ReadAsStringAsync();
        // StudentPaymentReceiptResponse.Result is a list, but the API can
        // return one receipt object in result. Normalize a real receipt to a
        // one-element array; do not turn an error object into a fake receipt.
        var root = Newtonsoft.Json.Linq.JToken.Parse(json);
        var envelope = root as Newtonsoft.Json.Linq.JObject;
        var resultProperty = envelope?.Property("result", StringComparison.OrdinalIgnoreCase);
        var receipt = resultProperty?.Value as Newtonsoft.Json.Linq.JObject;
        if (receipt != null)
        {
            var codeProperty = receipt.Property("code", StringComparison.OrdinalIgnoreCase);
            var messageProperty = receipt.Property("message", StringComparison.OrdinalIgnoreCase);
            int code;
            if (codeProperty != null && int.TryParse(codeProperty.Value.ToString(), out code) && code >= 400)
                throw new InvalidOperationException(messageProperty?.Value.ToString() ?? "Payment receipt was not found.");

            var isReceipt = receipt.Property("receiptNo", StringComparison.OrdinalIgnoreCase) != null ||
                            receipt.Property("studentName", StringComparison.OrdinalIgnoreCase) != null ||
                            receipt.Property("paidAmount", StringComparison.OrdinalIgnoreCase) != null;
            if (!isReceipt)
                throw new InvalidOperationException("Unexpected GetPaymentReceipts result object; expected receipt fields.");

            resultProperty.Value = new Newtonsoft.Json.Linq.JArray(receipt.DeepClone());
            json = root.ToString(Newtonsoft.Json.Formatting.None);
        }
        return JsonConvert.DeserializeObject<StudentPaymentReceiptResponse>(json)
               ?? new StudentPaymentReceiptResponse();
    }

    return new StudentPaymentReceiptResponse();
}
    public Task<BillReportsResponse> GetCancelledBills(Guid academicYearId, Guid termId)
        => GetAsync<BillReportsResponse>($"SmReport/GetCancelledBills?academicYearId={academicYearId}&termId={termId}");

    public Task<BillReportsResponse> BillReconciliation(DateTime startDate, DateTime endDate)
        => GetAsync<BillReportsResponse>($"SmReport/BillReconciliation?startDate={startDate:yyyy-MM-dd}&endDate={endDate:yyyy-MM-dd}");

    public Task<BillReportsResponse> BillReconciliationSummary(Guid academicYearId, Guid termId)
        => GetAsync<BillReportsResponse>($"SmReport/BillReconciliationSummary?academicYearId={academicYearId}&termId={termId}");
    
    
    public Task<SchPaymentResponse> GetPayments(DateTime startDate, DateTime endDate)
        => GetAsync<SchPaymentResponse>($"SmReport/GetPayments?startDate={startDate:yyyy-MM-dd}&endDate={endDate:yyyy-MM-dd}");
    
    public Task<SchPaymentResponse> GetCancelledPayment(Guid academicYearId, Guid termId)
        => GetAsync<SchPaymentResponse>($"SmReport/GetCancelledPayment?academicYearId={academicYearId}&termId={termId}");
    
    public Task<BillsAndPaymentsResponse> GetBillsAndPayments(DateTime startDate, DateTime endDate, Guid classId)
        => GetAsync<BillsAndPaymentsResponse>($"SmReport/GetBillsAndPayments?startDate={startDate:yyyy-MM-dd}&endDate={endDate:yyyy-MM-dd}&classId={classId}");
    
    public Task<CashierDailyResponse> GetCashierDailyPayments(DateTime startDate, DateTime endDate)
        => GetAsync<CashierDailyResponse>($"SmReport/GetCashierDailyPayments?startDate={startDate:yyyy-MM-dd}&endDate={endDate:yyyy-MM-dd}");
    
    public Task<BillItemPaymentResponse> GetBillItemsPayments(Guid academicYearId, Guid termId, Guid classId, DateTime startDate, DateTime endDate)
        => GetAsync<BillItemPaymentResponse>($"SmReport/GetBillItemsPayments?academicYearId={academicYearId}&termId={termId}&classId={classId}&startDate={startDate:yyyy-MM-dd}&endDate={endDate:yyyy-MM-dd}");
    
    public Task<BillReportsResponse> GetStudentBills(Guid academicYearId, Guid termId, Guid classId)
        => GetAsync<BillReportsResponse>($"SmReport/GetStudentBills?academicYearId={academicYearId}&termId={termId}&classId={classId}");
    
    public Task<StudentOpeningBalanceResponse> GetStudentsOpeningBalanceReport()
        => GetAsync<StudentOpeningBalanceResponse>($"SmReport/GetOpeningBalances");
    
    public Task<StudentOpeningBalanceResponse> GetClassOpeningBalances()
        => GetAsync<StudentOpeningBalanceResponse>($"SmReport/GetClassOpeningBalances");
    
    public Task<SchCreditMemoResponse> GetStudentCreditMemo(DateTime startDate, DateTime endDate)
        => GetAsync<SchCreditMemoResponse>($"SmReport/GetStudentCreditMemo?startDate={startDate:yyyy-MM-dd}&endDate={endDate:yyyy-MM-dd}");
    
    public Task<FeeSetUpItemResponse> GetFeeSetupItems(Guid academicYearId, Guid termId, Guid classId)
        => GetAsync<FeeSetUpItemResponse>($"SmReport/GetFeeSetupItems?academicYearId={academicYearId}&termId={termId}&classId={classId}");
    
    public Task<StudentDebtorResponse> GetStudentAccountStatus(Guid classId, DateTime asAtDate)
        => GetAsync<StudentDebtorResponse>($"SmReport/GetStudentAccountStatus?classId={classId}&asAtDate={asAtDate:yyyy-MM-dd}");
    
    //emailing
    public async Task<JObject> GetSmEmailSettings() => await SmEmailRequest(HttpMethod.Get, "GetSettings", null);
    public async Task<JObject> DispatchTerminalReport(SmEmailApiRequest input) => await SmEmailRequest(HttpMethod.Post, "DispatchTerminalReport", input);
    public async Task<JObject> DispatchMidTermReport(SmEmailApiRequest input) => await SmEmailRequest(HttpMethod.Post, "DispatchMidTermReport", input);
    public async Task<JObject> DispatchBillReport(SmEmailApiRequest input) => await SmEmailRequest(HttpMethod.Post, "DispatchBillReport", input);
    public async Task<JObject> DispatchPaymentReport(SmEmailApiRequest input) => await SmEmailRequest(HttpMethod.Post, "DispatchPaymentReport", input);
    public async Task<JObject> TestSmtp() => await SmEmailRequest(HttpMethod.Post, "TestSmtp", new { });
    private async Task<JObject> SmEmailRequest(HttpMethod method, string action, object? body)
    {
        using var request = new HttpRequestMessage(method, $"{_apiBaseUrl}SmEmail/{action}");
        request.Headers.Add("Authorization", $"Bearer {_claimsHelper.GetAuthToken()}");
        if (body != null) request.Content = new StringContent(JsonConvert.SerializeObject(body), Encoding.UTF8, "application/json");
        using var response = await _httpClient.SendAsync(request);
        string json = await response.Content.ReadAsStringAsync();
        try
        {
            var root = JObject.Parse(json);
            var result = root["result"] as JObject ?? root["Result"] as JObject;
            if (response.IsSuccessStatusCode && result != null) return result;
            // Only treat a non-envelope object as a direct response. An ABP envelope with
            // a null result must not be mistaken for a successful settings payload.
            bool isEnvelope = root.ContainsKey("result") || root.ContainsKey("Result") || root.ContainsKey("__abp");
            if (response.IsSuccessStatusCode && !isEnvelope && (root["success"] != null || root["Success"] != null)) return root;
            string? backendMessage = (string?)root["error"]?["message"] ?? (string?)root["Error"]?["Message"] ?? (string?)root["message"] ?? (string?)root["Message"];
            return new JObject { ["success"] = false, ["message"] = !string.IsNullOrWhiteSpace(backendMessage) ? $"Backend HTTP {(int)response.StatusCode}: {backendMessage}" : $"Backend HTTP {(int)response.StatusCode}: missing or invalid response payload." };
        }
        catch (JsonException) { return new JObject { ["success"] = false, ["message"] = $"Backend HTTP {(int)response.StatusCode}: invalid response." }; }
    }


}